import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import type { ChatStatus, UIMessage } from "ai";
import {
  BookOpenCheck,
  MessageCircle,
  MessageSquarePlus,
  Pin,
  PinOff,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useLiveVoice, type LiveEvent } from "@/hooks/use-live-voice";

type AssistantThread = {
  id: string;
  title: string;
  is_pinned: boolean;
  updated_at: string;
};

type StoredMessage = {
  id: string;
  role: string;
  content: string;
};

type StreamEvent =
  | { type: "delta"; delta: string }
  | { type: "done"; messageId: string; warning?: string }
  | { type: "error"; error: string };

function toUiMessages(rows: StoredMessage[]): UIMessage[] {
  return rows.flatMap((row) => {
    if (row.role !== "user" && row.role !== "assistant") return [];
    return [
      { id: row.id, role: row.role, parts: [{ type: "text", text: row.content }] } as UIMessage,
    ];
  });
}

async function listThreads(): Promise<AssistantThread[]> {
  const { data, error } = await supabase
    .from("chat_threads")
    .select("id,title,is_pinned,updated_at")
    .order("is_pinned", { ascending: false })
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

async function createThread(): Promise<string> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error("Please sign in to start a conversation.");
  const { data, error } = await supabase
    .from("chat_threads")
    .insert({ user_id: authData.user.id })
    .select("id")
    .single();
  if (error || !data) throw new Error("A new conversation could not be started.");
  return data.id;
}

function ThreadSidebar({ activeId }: { activeId?: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: threads = [], isLoading } = useQuery({
    queryKey: ["assistant-threads"],
    queryFn: listThreads,
  });

  const startNew = async () => {
    try {
      const id = await createThread();
      await queryClient.invalidateQueries({ queryKey: ["assistant-threads"] });
      await navigate({ to: "/assistant/$threadId", params: { threadId: id } });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "A new conversation could not be started.",
      );
    }
  };

  const togglePin = async (thread: AssistantThread) => {
    const { error } = await supabase
      .from("chat_threads")
      .update({ is_pinned: !thread.is_pinned })
      .eq("id", thread.id);
    if (error) {
      toast.error("This conversation could not be updated.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["assistant-threads"] });
  };

  const removeThread = async (thread: AssistantThread) => {
    if (!window.confirm("Delete this conversation and its messages?")) return;
    const { error } = await supabase.from("chat_threads").delete().eq("id", thread.id);
    if (error) {
      toast.error("This conversation could not be deleted.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["assistant-threads"] });
    if (activeId === thread.id) await navigate({ to: "/assistant" });
  };

  return (
    <aside className="flex min-h-0 flex-col border-b border-border lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between gap-3 border-b border-border p-3">
        <h2 className="text-sm font-semibold text-foreground">Conversations</h2>
        <Button
          size="icon"
          variant="outline"
          onClick={startNew}
          aria-label="New conversation"
          title="New conversation"
        >
          <MessageSquarePlus />
        </Button>
      </div>
      <div className="max-h-48 flex-1 space-y-1 overflow-y-auto p-2 lg:max-h-none">
        {isLoading && (
          <p className="px-3 py-5 text-sm text-muted-foreground">Loading conversations…</p>
        )}
        {!isLoading && threads.length === 0 && (
          <p className="px-3 py-5 text-sm text-muted-foreground">
            Your saved conversations will appear here.
          </p>
        )}
        {threads.map((thread) => (
          <div
            key={thread.id}
            className={`flex items-center gap-1 rounded-md px-1 ${activeId === thread.id ? "bg-accent text-accent-foreground" : "hover:bg-muted"}`}
          >
            <Link
              to="/assistant/$threadId"
              params={{ threadId: thread.id }}
              className="min-w-0 flex-1 truncate px-2 py-2 text-sm font-medium text-foreground"
            >
              {thread.is_pinned && <Pin className="mr-1 inline size-3" aria-label="Pinned" />}
              {thread.title || "New conversation"}
            </Link>
            <Button
              size="icon"
              variant="ghost"
              className="shrink-0"
              aria-label={thread.is_pinned ? "Unpin conversation" : "Pin conversation"}
              title={thread.is_pinned ? "Unpin conversation" : "Pin conversation"}
              onClick={() => void togglePin(thread)}
            >
              {thread.is_pinned ? <PinOff /> : <Pin />}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="shrink-0"
              aria-label="Delete conversation"
              title="Delete conversation"
              onClick={() => void removeThread(thread)}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
      </div>
    </aside>
  );
}

export function AssistantHome() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: threads = [] } = useQuery({
    queryKey: ["assistant-threads"],
    queryFn: listThreads,
  });

  const startNew = async () => {
    try {
      const id = await createThread();
      await queryClient.invalidateQueries({ queryKey: ["assistant-threads"] });
      await navigate({ to: "/assistant/$threadId", params: { threadId: id } });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "A new conversation could not be started.",
      );
    }
  };

  const mostRecent = threads[0];
  return (
    <div className="grid min-h-[calc(100dvh-10rem)] overflow-hidden border border-border bg-card lg:grid-cols-[16rem_minmax(0,1fr)]">
      <ThreadSidebar />
      <section className="flex min-w-0 flex-col items-center justify-center px-5 py-12 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <BookOpenCheck className="size-7" />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-foreground">Your StudyPilot companion</h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Ask about a lesson, make a plan, or just talk. Your conversations stay saved to your
          account.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button onClick={startNew}>
            <Plus /> New conversation
          </Button>
          {mostRecent && (
            <Button asChild variant="outline">
              <Link to="/assistant/$threadId" params={{ threadId: mostRecent.id }}>
                Continue recent
              </Link>
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}

function VoicePanel({ hidden }: { hidden: boolean }) {
  const [accessToken, setAccessToken] = useState("");
  const [captions, setCaptions] = useState<
    Array<{ id: string; role: "user" | "assistant"; text: string }>
  >([]);

  useEffect(() => {
    void supabase.auth
      .getSession()
      .then(({ data }) => setAccessToken(data.session?.access_token ?? ""));
    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      setAccessToken(session?.access_token ?? ""),
    );
    return () => data.subscription.unsubscribe();
  }, []);

  const onEvent = useCallback((event: LiveEvent) => {
    if (
      event.type !== "session.input_transcript.delta" &&
      event.type !== "session.output_transcript.delta"
    )
      return;
    if (typeof event["delta"] !== "string" || !event["delta"]) return;
    const role = event.type === "session.input_transcript.delta" ? "user" : "assistant";
    const id =
      typeof event["item_id"] === "string"
        ? event["item_id"]
        : `${role}-${String(event["start_ms"] ?? 0)}`;
    setCaptions((previous) => {
      const found = previous.findIndex((line) => line.id === id);
      if (found < 0) return [...previous, { id, role, text: event["delta"] as string }];
      return previous.map((line, index) =>
        index === found ? { ...line, text: line.text + (event["delta"] as string) } : line,
      );
    });
  }, []);
  const call = useLiveVoice({ accessToken, onEvent });

  return (
    <section hidden={hidden} className="space-y-4 border-b border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-foreground">Talk with StudyPilot</h2>
          <p className="text-sm text-muted-foreground">
            Speak naturally; you can interrupt at any time.
          </p>
        </div>
        {call.status === "connected" ? (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => call.setMuted(!call.muted)}>
              {call.muted ? "Unmute" : "Mute"}
            </Button>
            <Button variant="destructive" onClick={call.stop}>
              <X /> End call
            </Button>
          </div>
        ) : (
          <Button
            onClick={call.start}
            disabled={!accessToken || call.status === "connecting" || call.status === "stopping"}
          >
            <MessageCircle /> {call.status === "connecting" ? "Connecting…" : "Start talking"}
          </Button>
        )}
      </div>
      <audio
        ref={call.audioRef}
        autoPlay
        controls
        className="w-full"
        aria-label="StudyPilot voice audio"
      />
      {call.error && (
        <p role="alert" className="text-sm text-destructive">
          {call.error}
        </p>
      )}
      {call.playbackBlocked && (
        <Button variant="outline" onClick={call.resumePlayback}>
          Play audio
        </Button>
      )}
      {captions.length > 0 && (
        <div
          aria-live="polite"
          className="max-h-48 space-y-2 overflow-y-auto rounded-md bg-muted p-3"
        >
          {captions.map((line) => (
            <p key={line.id} className="text-sm">
              <span className="font-semibold capitalize">{line.role}: </span>
              {line.text}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

export function AssistantConversation({ threadId }: { threadId: string }) {
  const queryClient = useQueryClient();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [problem, setProblem] = useState("");
  const [failedDraft, setFailedDraft] = useState("");
  const [voiceOpen, setVoiceOpen] = useState(false);

  const threadQuery = useQuery({
    queryKey: ["assistant-thread", threadId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_threads")
        .select("id,title,is_pinned")
        .eq("id", threadId)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("This conversation is unavailable.");
      return data;
    },
  });
  const messageQuery = useQuery({
    queryKey: ["assistant-messages", threadId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("id,role,content")
        .eq("thread_id", threadId)
        .order("created_at");
      if (error) throw error;
      return toUiMessages(data ?? []);
    },
  });

  useEffect(() => {
    if (messageQuery.data) {
      setMessages(messageQuery.data);
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }, [threadId, messageQuery.data]);

  const cancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus("ready");
  };

  const sendMessage = async ({ text }: { text: string }) => {
    const content = text.trim();
    if (!content || status === "submitted" || status === "streaming") return;
    const userMessage: UIMessage = {
      id: crypto.randomUUID(),
      role: "user",
      parts: [{ type: "text", text: content }],
    };
    const assistantId = crypto.randomUUID();
    setMessages((previous) => [
      ...previous,
      userMessage,
      { id: assistantId, role: "assistant", parts: [{ type: "text", text: "" }] },
    ]);
    setStatus("submitted");
    setProblem("");
    setFailedDraft("");
    requestAnimationFrame(() => textareaRef.current?.focus());

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const { data: authData, error: authError } = await supabase.auth.getSession();
      const accessToken = authData.session?.access_token;
      if (authError || !accessToken)
        throw new Error("Please sign in again to continue this conversation.");
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ threadId, messageId: userMessage.id, message: content }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "StudyPilot could not answer just now.");
      }
      const reader = response.body?.getReader();
      if (!reader) throw new Error("The response could not be read.");

      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";
      const handle = (event: StreamEvent) => {
        if (event.type === "delta") {
          answer += event["delta"];
          setStatus("streaming");
          setMessages((previous) =>
            previous.map((message) =>
              message.id === assistantId
                ? { ...message, parts: [{ type: "text", text: answer }] }
                : message,
            ),
          );
        } else if (event.type === "done") {
          setMessages((previous) =>
            previous.map((message) =>
              message.id === assistantId ? { ...message, id: event.messageId } : message,
            ),
          );
          if (event.warning) setProblem(event.warning);
        } else {
          setProblem(event.error);
          setFailedDraft(content);
        }
      };
      const parseFrames = () => {
        let boundary = buffer.indexOf("\n\n");
        while (boundary >= 0) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const data = frame
            .split("\n")
            .find((line) => line.startsWith("data:"))
            ?.slice(5)
            .trim();
          if (data) {
            try {
              handle(JSON.parse(data) as StreamEvent);
            } catch {
              setProblem("A response update could not be read.");
            }
          }
          boundary = buffer.indexOf("\n\n");
        }
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        parseFrames();
      }
      if (buffer.trim()) parseFrames();
      if (!answer.trim()) throw new Error("StudyPilot did not return an answer.");
      await queryClient.invalidateQueries({ queryKey: ["assistant-threads"] });
      setStatus("ready");
    } catch (error) {
      if (controller.signal.aborted) return;
      setProblem(error instanceof Error ? error.message : "StudyPilot could not answer just now.");
      setFailedDraft(content);
      setStatus("error");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  };

  const togglePinned = async () => {
    const thread = threadQuery.data;
    if (!thread) return;
    const { error } = await supabase
      .from("chat_threads")
      .update({ is_pinned: !thread.is_pinned })
      .eq("id", threadId);
    if (error) {
      toast.error("This conversation could not be updated.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["assistant-thread", threadId] });
    await queryClient.invalidateQueries({ queryKey: ["assistant-threads"] });
  };

  const toggleVoice = () => setVoiceOpen((open) => !open);
  const thread = threadQuery.data;

  return (
    <div className="grid min-h-[calc(100dvh-10rem)] overflow-hidden border border-border bg-card lg:grid-cols-[16rem_minmax(0,1fr)]">
      <ThreadSidebar activeId={threadId} />
      <section className="flex min-h-[32rem] min-w-0 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
              <BookOpenCheck className="size-4" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-semibold text-foreground">
                {thread?.title ?? "StudyPilot assistant"}
              </h1>
              <p className="text-xs text-muted-foreground">Study help or everyday conversation</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant={voiceOpen ? "secondary" : "outline"}
              size="sm"
              onClick={toggleVoice}
              aria-pressed={voiceOpen}
            >
              <MessageCircle /> Voice
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void togglePinned()}
              aria-label={thread?.is_pinned ? "Unpin conversation" : "Pin conversation"}
              title={thread?.is_pinned ? "Unpin conversation" : "Pin conversation"}
            >
              {thread?.is_pinned ? <PinOff /> : <Pin />}
            </Button>
          </div>
        </header>
        <VoicePanel hidden={!voiceOpen} />
        <Conversation className="min-h-0 flex-1">
          <ConversationContent className="mx-auto w-full max-w-3xl gap-5 px-4 py-6">
            {threadQuery.isError || messageQuery.isError ? (
              <div className="space-y-3 py-10 text-center text-sm text-destructive">
                <p>Could not load this conversation. Please try again.</p>
                <Button
                  variant="outline"
                  onClick={() => {
                    void threadQuery.refetch();
                    void messageQuery.refetch();
                  }}
                >
                  Try again
                </Button>
              </div>
            ) : threadQuery.isLoading || messageQuery.isLoading ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Opening conversation…
              </p>
            ) : messages.length === 0 ? (
              <ConversationEmptyState
                icon={<BookOpenCheck className="size-7" />}
                title="What would you like to work on?"
                description="Ask a question, get help with your study plan, or just say hello."
              />
            ) : (
              messages.map((message) => {
                const text = message.parts
                  .filter((part) => part.type === "text")
                  .map((part) => part.text)
                  .join("");
                return (
                  <Message key={message.id} from={message.role}>
                    <MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                      {message.role === "assistant" ? (
                        text ? (
                          <MessageResponse
                            isAnimating={
                              status === "streaming" && message === messages[messages.length - 1]
                            }
                          >
                            {text}
                          </MessageResponse>
                        ) : status === "submitted" ? (
                          <Shimmer>Thinking…</Shimmer>
                        ) : null
                      ) : (
                        text
                      )}
                    </MessageContent>
                  </Message>
                );
              })
            )}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>
        {problem && (
          <div
            role="status"
            className="mx-auto w-full max-w-3xl space-y-2 px-4 pb-2 text-sm text-destructive"
          >
            <p>{problem}</p>
            {failedDraft && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const input = textareaRef.current;
                  if (!input) return;
                  input.value = [input.value.trim(), failedDraft].filter(Boolean).join("\n");
                  input.focus();
                  setFailedDraft("");
                }}
              >
                Copy message to composer
              </Button>
            )}
          </div>
        )}
        <div className="mx-auto w-full max-w-3xl p-4 pt-2">
          <PromptInput onSubmit={sendMessage} className="border-border bg-background">
            <PromptInputTextarea
              ref={textareaRef}
              autoFocus
              aria-label="Message StudyPilot"
              placeholder="Message StudyPilot…"
              disabled={status === "submitted" || status === "streaming"}
            />
            <PromptInputFooter className="justify-end">
              <PromptInputSubmit
                status={status}
                disabled={status === "submitted" || status === "streaming"}
                onStop={cancel}
              />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </section>
    </div>
  );
}
