import { GatewayError, streamResponse, type ResponsesInputItem } from "@lovable.dev/ai-gateway";
import { createClient } from "@supabase/supabase-js";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

const chatRequest = z.object({
  threadId: z.string().uuid(),
  messageId: z.string().uuid(),
  message: z.string().trim().min(1).max(2000),
});

function failureMessage(error: unknown): string {
  if (!(error instanceof GatewayError))
    return "StudyPilot could not finish that answer. Your message is saved; you can try again.";
  if (error.code === "payment_required")
    return "AI credits are unavailable right now. Your message is saved.";
  if (error.code === "rate_limited")
    return "StudyPilot is busy right now. Your message is saved; try again shortly.";
  if (error.code === "permission_denied")
    return "AI access is unavailable for this request. Your message is saved.";
  if (error.code === "request_rejected")
    return "StudyPilot could not accept that request. Your message is saved.";
  return "StudyPilot could not finish that answer. Your message is saved; you can try again.";
}

function responseItem(message: { role: string; content: string }): ResponsesInputItem | null {
  if (message.role === "assistant") return { role: "assistant", content: message.content };
  if (message.role === "user") return { role: "user", content: message.content };
  return null;
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authorization = request.headers.get("authorization") ?? "";
        const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
        if (!accessToken || accessToken.length > 8192)
          return Response.json({ error: "Please sign in to chat." }, { status: 401 });

        let parsed: z.infer<typeof chatRequest>;
        try {
          parsed = chatRequest.parse(await request.json());
        } catch {
          return Response.json({ error: "The message could not be read." }, { status: 400 });
        }

        const url = process.env["SUPABASE_URL"];
        const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !publishableKey)
          return Response.json({ error: "Chat is temporarily unavailable." }, { status: 503 });

        const supabase = createClient<Database>(url, publishableKey, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
          global: {
            fetch: (input, init) => {
              const headers = new Headers(init?.headers);
              headers.set("apikey", publishableKey);
              headers.set("Authorization", `Bearer ${accessToken}`);
              return fetch(input, { ...init, headers });
            },
          },
        });
        const { data: authData, error: authError } = await supabase.auth.getUser(accessToken);
        if (authError || !authData.user)
          return Response.json({ error: "Please sign in to chat." }, { status: 401 });

        const { data: thread, error: threadError } = await supabase
          .from("chat_threads")
          .select("id,title")
          .eq("id", parsed.threadId)
          .maybeSingle();
        if (threadError)
          return Response.json({ error: "The conversation could not be opened." }, { status: 500 });
        if (!thread)
          return Response.json({ error: "That conversation is unavailable." }, { status: 404 });

        const { data: previousRows, error: historyError } = await supabase
          .from("chat_messages")
          .select("role,content")
          .eq("thread_id", thread.id)
          .order("created_at", { ascending: false })
          .limit(20);
        if (historyError)
          return Response.json(
            { error: "Conversation history could not be loaded." },
            { status: 500 },
          );

        const { error: insertError } = await supabase.from("chat_messages").insert({
          id: parsed.messageId,
          thread_id: thread.id,
          user_id: authData.user.id,
          role: "user",
          content: parsed.message,
        });
        if (insertError)
          return Response.json(
            { error: "Your message could not be saved. Please try again." },
            { status: 500 },
          );

        const threadUpdate = await supabase
          .from("chat_threads")
          .update({
            title: thread.title === "New conversation" ? parsed.message.slice(0, 52) : thread.title,
            updated_at: new Date().toISOString(),
          })
          .eq("id", thread.id);
        const threadWarning = threadUpdate.error
          ? "Your message was saved, but this conversation could not be moved to the top."
          : undefined;

        const [profileResult, subjectResult, examResult] = await Promise.all([
          supabase
            .from("profiles")
            .select("daily_study_hours")
            .eq("user_id", authData.user.id)
            .maybeSingle(),
          supabase.from("subjects").select("name").eq("user_id", authData.user.id),
          supabase
            .from("exams")
            .select("type,exam_date")
            .eq("user_id", authData.user.id)
            .gte("exam_date", new Date().toISOString().slice(0, 10))
            .order("exam_date")
            .limit(5),
        ]);
        const context = [
          subjectResult.error
            ? "Subjects are not available."
            : `Subjects: ${(subjectResult.data ?? []).map((subject) => subject.name).join(", ") || "not added yet"}.`,
          profileResult.error
            ? ""
            : `Daily study time: ${profileResult.data?.daily_study_hours ?? 2} hours.`,
          examResult.error
            ? ""
            : `Upcoming exams: ${(examResult.data ?? []).map((exam) => `${exam.type} on ${exam.exam_date}`).join(", ") || "none listed"}.`,
        ]
          .filter(Boolean)
          .join(" ");
        const input = (previousRows ?? [])
          .reverse()
          .map(responseItem)
          .filter((item): item is ResponsesInputItem => item !== null);
        input.push({ role: "user", content: parsed.message });

        let gatewayStream: Awaited<ReturnType<typeof streamResponse>>;
        try {
          gatewayStream = await streamResponse(
            {
              model: "openai/gpt-6-astra",
              instructions: `You are StudyPilot, a helpful study companion. Answer both study questions and ordinary conversation naturally. Keep answers short and easy to scan. Use brief paragraphs and simple bullets when useful; do not force the conversation back to studying. For study help, use this student's context: ${context}`,
              input,
              reasoning: { effort: "low" },
            },
            { signal: request.signal, runId: crypto.randomUUID() },
          );
        } catch (error) {
          return Response.json({ error: failureMessage(error) }, { status: 503 });
        }

        const encoder = new TextEncoder();
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            const emit = (event: object) =>
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
            void (async () => {
              let answer = "";
              let completed = false;
              try {
                for await (const event of gatewayStream) {
                  if (event.type === "response.output_text.delta") {
                    answer += event.delta;
                    emit({ type: "delta", delta: event.delta });
                  } else if (event.type === "response.completed") {
                    completed = event.response.status === "completed";
                  }
                }
                if (!completed || !answer.trim()) throw new Error("The answer did not finish.");
                const { data: savedMessage, error: saveError } = await supabase
                  .from("chat_messages")
                  .insert({
                    thread_id: thread.id,
                    user_id: authData.user.id,
                    role: "assistant",
                    content: answer,
                  })
                  .select("id")
                  .single();
                if (saveError || !savedMessage) throw new Error("The answer could not be saved.");
                emit({ type: "done", messageId: savedMessage.id, warning: threadWarning });
              } catch (error) {
                if (!request.signal.aborted) emit({ type: "error", error: failureMessage(error) });
              } finally {
                controller.close();
              }
            })();
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
          },
        });
      },
    },
  },
});
