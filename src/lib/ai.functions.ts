import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { GatewayError, generateResponse } from "@lovable.dev/ai-gateway";
import { fillPlanCoverage } from "@/lib/plan-coverage";

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

async function callAI(messages: ChatMessage[], effort: "low" | "medium" = "low"): Promise<string> {
  const instructions = messages.find((message) => message.role === "system")?.content;
  const input = messages
    .filter((message) => message.role !== "system")
    .map(({ role, content }) => ({ role, content }));

  try {
    const response = await generateResponse(
      {
        model: "openai/gpt-6-astra",
        instructions: instructions ?? null,
        input,
        reasoning: { effort },
      },
      { runId: crypto.randomUUID() },
    );
    if (response.status !== "completed") throw new Error("AI did not finish its response.");
    const output = response.output
      .filter((item) => item.type === "message")
      .flatMap((item) => item.content)
      .filter((part) => part.type === "output_text")
      .map((part) => part.text)
      .join("\n");
    if (!output.trim()) throw new Error("AI returned an empty response. Please try again.");
    return output;
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
    if (error.code === "payment_required")
      throw new Error("AI credits are exhausted. Please add credits to continue.");
    if (error.code === "rate_limited")
      throw new Error("AI is busy right now. Please try again in a minute.");
    if (error.code === "permission_denied")
      throw new Error("AI access is currently unavailable for this request.");
    throw new Error("StudyPilot could not finish this request. Please try again later.");
  }
}

function extractJson<T>(text: string): T {
  let cleaned = text.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```\s*$/, "")
      .trim();
  }
  const start = cleaned.search(/[{[]/);
  if (start === -1) throw new Error("AI response was not valid JSON");
  const sub = cleaned.slice(start);
  // try progressively shorter substrings to tolerate trailing prose
  let end = Math.max(sub.lastIndexOf("}"), sub.lastIndexOf("]"));
  while (end > 0) {
    try {
      return JSON.parse(sub.slice(0, end + 1)) as T;
    } catch {
      end = sub.slice(0, end).search(/[}\]](?=[^}\]]*$)/);
      if (end <= 0) break;
    }
  }
  return JSON.parse(sub) as T;
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function loadContext(supabase: SupabaseClient<Database>, userId: string) {
  const [profile, subjects, topics, exams] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("subjects").select("*").eq("user_id", userId),
    supabase.from("topics").select("*").eq("user_id", userId),
    supabase.from("exams").select("*").eq("user_id", userId),
  ]);
  for (const [name, result] of [
    ["profile", profile],
    ["subjects", subjects],
    ["topics", topics],
    ["exams", exams],
  ] as const) {
    if (result.error) throw new Error("Could not load " + name + ": " + result.error.message);
  }
  return {
    profile: profile.data,
    subjects: subjects.data ?? [],
    topics: topics.data ?? [],
    exams: exams.data ?? [],
  };
}

export const generatePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { profile, subjects, topics, exams } = await loadContext(supabase, userId);

    if (!subjects.length) throw new Error("Add at least one subject before generating a plan.");

    const today = todayStr();
    const lastDay = new Date(Date.parse(today + "T00:00:00Z") + 13 * 86400000)
      .toISOString()
      .slice(0, 10);
    const [completedResult, missedResult] = await Promise.all([
      supabase
        .from("study_sessions")
        .select("date,start_time,end_time")
        .eq("user_id", userId)
        .eq("status", "done")
        .gte("date", today)
        .lte("date", lastDay),
      supabase
        .from("study_sessions")
        .select("subject_id,topic_id")
        .eq("user_id", userId)
        .eq("status", "missed")
        .order("date", { ascending: false })
        .limit(30),
    ]);
    if (completedResult.error || missedResult.error) {
      throw new Error("Could not load previous study sessions. Please try again.");
    }
    const prompt = `You are a study planning engine. Build a day-wise study schedule for the next 14 days starting ${today}.

Student profile:
- Daily study hours available: ${profile?.daily_study_hours ?? 2}
- Preferred study time: ${profile?.preferred_time ?? "evening"} (morning starts 07:00, evening 17:00, night 20:00)
- Weekly off day: ${profile?.weekly_off_day ?? "sunday"} (schedule NOTHING on this weekday)

Subjects (id, name, difficulty 1-5, priority 1-5, basics level):
${subjects.map((s) => `- ${s.id} | ${s.name} | diff ${s.difficulty} | prio ${s.priority} | basics ${s.basics_level}`).join("\n")}

Topics (id, subject_id, title, is_basic, status, estimated_hours):
${topics.map((t) => `- ${t.id} | subj ${t.subject_id} | ${t.title} | basic=${t.is_basic} | ${t.status} | ${t.estimated_hours}h`).join("\n") || "(none)"}

Upcoming exams (subject_id, type, date, syllabus, target marks):
${exams.map((e) => `- subj ${e.subject_id} | ${e.type} | ${e.exam_date} | syllabus: ${e.syllabus_topics} | target: ${e.target_marks ?? "n/a"}`).join("\n") || "(none)"}

Completed sessions to preserve:
${(completedResult.data ?? []).map((s) => `- ${s.date} ${s.start_time}–${s.end_time}`).join("\n") || "(none)"}

Missed work to include again when unfinished:
${(missedResult.data ?? []).map((s) => `- subject ${s.subject_id} | topic ${s.topic_id ?? "none"}`).join("\n") || "(none)"}

Rules:
1. Cover topics with is_basic=true and status != done FIRST, before advanced topics.
2. Plan across ALL subjects; do not spend the plan on a single subject. Give every subject with unfinished topics at least one session, then distribute remaining time by difficulty and priority.
3. In the 3 days before each exam, schedule revision sessions for that subject (notes starting with "Revision:").
4. Never schedule on the weekly off day. Never exceed daily study hours per day.
5. Session length 1-2 hours. Times in 24h HH:MM, aligned to the preferred time block.
6. Give every upcoming exam in the 14-day window a revision session during the 3 days before it. Do not omit an exam because another subject is higher priority.
7. Only use subject_id and topic_id values from the lists above. topic_id may be null for revision sessions.
8. Avoid completed time slots and count them toward the daily limit. Include each unfinished topic and missed work.

Return ONLY a JSON array, no prose:
[{"date":"YYYY-MM-DD","start_time":"HH:MM","end_time":"HH:MM","subject_id":"...","topic_id":"...or null","notes":"short goal"}]`;

    const raw = await callAI(
      [
        { role: "system", content: "You output only valid JSON. No markdown, no commentary." },
        { role: "user", content: prompt },
      ],
      "medium",
    );

    const parsed = z
      .array(
        z.object({
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          start_time: z.string().regex(/^\d{2}:\d{2}$/),
          end_time: z.string().regex(/^\d{2}:\d{2}$/),
          subject_id: z.string().uuid(),
          topic_id: z.string().uuid().nullable(),
          notes: z.string().trim().min(1).max(300),
        }),
      )
      .min(1)
      .max(100)
      .safeParse(extractJson<unknown>(raw));
    if (!parsed.success) throw new Error("AI returned an invalid plan. Please try again.");
    const rows = parsed.data;

    const coveredRows = fillPlanCoverage({
      proposed: rows,
      subjects,
      topics,
      exams,
      today,
      weeklyOffDay: profile?.weekly_off_day ?? "sunday",
      dailyStudyHours: Number(profile?.daily_study_hours ?? 2),
      preferredTime: profile?.preferred_time ?? "evening",
      completedSessions: completedResult.data ?? [],
      missedSessions: missedResult.data ?? [],
    });
    if (!coveredRows.length)
      throw new Error("AI could not build a plan from your data. Add topics and try again.");

    // Keep the old plan until the replacement has been saved successfully.
    const previous = await supabase
      .from("study_sessions")
      .select("id")
      .eq("user_id", userId)
      .eq("status", "planned")
      .gte("date", today)
      .lte("date", lastDay);
    if (previous.error) throw new Error("Could not load the previous plan.");

    const { error } = await supabase
      .from("study_sessions")
      .insert(coveredRows.map((row) => ({ ...row, user_id: userId, status: "planned" })));
    if (error) throw new Error("Could not save the new plan: " + error.message);
    const previousIds = (previous.data ?? []).map((row: { id: string }) => row.id);
    if (previousIds.length) {
      const removed = await supabase
        .from("study_sessions")
        .delete()
        .eq("user_id", userId)
        .eq("status", "planned")
        .in("id", previousIds);
      if (removed.error) {
        throw new Error(
          "The new plan was saved, but the previous planned sessions could not be removed. Check the schedule before generating again.",
        );
      }
    }

    return { created: coveredRows.length };
  });

export const explainBasics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ subjectName: z.string().min(1), topicTitle: z.string().optional() }).parse(data),
  )
  .handler(async ({ data }) => {
    const target = data.topicTitle
      ? `the topic "${data.topicTitle}" in the subject "${data.subjectName}"`
      : `the subject "${data.subjectName}"`;
    const raw = await callAI([
      {
        role: "system",
        content: "You are a friendly tutor. Output only valid JSON, no markdown.",
      },
      {
        role: "user",
        content: `Explain the basics of ${target} to a complete beginner. Return ONLY JSON:
{"explanation":"2-3 short paragraphs, beginner friendly","key_points":["point",...],"practice_questions":["q1","q2","q3","q4","q5"]}
Include exactly 5 practice questions with no answers.`,
      },
    ]);
    const parsed = extractJson<{
      explanation: string;
      key_points: string[];
      practice_questions: string[];
    }>(raw);
    return {
      explanation: String(parsed.explanation ?? ""),
      keyPoints: Array.isArray(parsed.key_points) ? parsed.key_points.map(String) : [],
      questions: Array.isArray(parsed.practice_questions)
        ? parsed.practice_questions.map(String)
        : [],
    };
  });

export const examCoach = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ examId: z.string().min(1) }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: exam, error } = await supabase
      .from("exams")
      .select("*, subjects(name)")
      .eq("id", data.examId)
      .eq("user_id", userId)
      .single();
    if (error || !exam) throw new Error("Exam not found");

    const daysLeft = Math.max(
      0,
      Math.ceil((new Date(exam.exam_date + "T00:00:00").getTime() - Date.now()) / 86400000),
    );

    const raw = await callAI([
      { role: "system", content: "You are a motivational exam coach. Output only valid JSON." },
      {
        role: "user",
        content: `A student has a ${exam.type === "mid" ? "midterm" : "final"} exam in "${exam.subjects?.name ?? "a subject"}" in ${daysLeft} day(s). Syllabus: ${exam.syllabus_topics || "not specified"}. Target marks: ${exam.target_marks ?? "not set"}.
Return ONLY JSON: {"tip":"one short daily motivational tip (1-2 sentences)","strategy":"a concrete revision strategy for the remaining days (3-5 sentences)"}`,
      },
    ]);
    const parsed = extractJson<{ tip: string; strategy: string }>(raw);
    return { tip: String(parsed.tip ?? ""), strategy: String(parsed.strategy ?? ""), daysLeft };
  });

export const studyChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        message: z.string().min(1).max(2000),
        history: z
          .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
          .max(20)
          .optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { profile, subjects, exams } = await loadContext(supabase, userId);
    const system = `You are StudyPilot, a helpful study assistant. The student studies: ${subjects.map((s) => s.name).join(", ") || "nothing yet"}. Daily hours: ${profile?.daily_study_hours ?? 2}. Upcoming exams: ${exams.map((e) => `${e.type} on ${e.exam_date}`).join(", ") || "none"}. Answer study questions concisely and encouragingly. Plain text, no markdown headers.`;
    const messages: ChatMessage[] = [
      { role: "system", content: system },
      ...(data.history ?? []).map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { role: "user", content: data.message },
    ];
    const reply = await callAI(messages);
    return { reply };
  });
