import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCheck, Send, UserRound } from "lucide-react";
import { api } from "../lib/api";
import type { Message, Thread, User } from "../types";

type Props = { thread: Thread; user: User; onRead?: (threadId: string) => void };

export function ThreadView({ thread, user, onRead }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const load = () => api<Message[]>(`/api/threads/${thread.id}/messages`)
      .then((rows) => {
        if (!active) return;
        setMessages(rows);
        // GET /api/threads/:id/messages marks this thread's unread messages as
        // read server-side (and zeroes threads.unreadCount there), but that
        // response only updates this component's own `messages` state. The
        // sidebar's unread badge in MessagesPage reads from a separate `threads`
        // array fetched once on mount, so without this callback it never learns
        // the count changed and keeps showing a stale number after you open a thread.
        onRead?.(thread.id);
      })
      .catch(() => { if (active) setError("Messages could not be refreshed."); });
    load();
    const timer = window.setInterval(load, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [thread.id]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const content = draft.trim();
    if (!content) return;
    const temporaryId = `optimistic-${crypto.randomUUID()}`;
    const optimistic: Message = {
      id: temporaryId,
      content,
      status: "sent",
      createdAt: new Date().toISOString(),
      senderId: user.id,
      senderName: user.name,
      optimistic: true,
    };
    setMessages((current) => [...current, optimistic]);
    setDraft("");
    setError("");
    try {
      const saved = await api<Message>(`/api/threads/${thread.id}/messages`, {
        method: "POST",
        body: { content },
      });
      setMessages((current) => current.map((message) => message.id === temporaryId ? saved : message));
    } catch {
      setError("Your message could not be confirmed. Check your connection before trying again.");
    }
  }

  return (
    <section className="thread-view">
      <header className="thread-header">
        <div className="avatar">{thread.clientName.split(" ").map((part) => part[0]).join("")}</div>
        <div><h2>{thread.title}</h2><span><UserRound size={13} /> {thread.clientName}</span></div>
      </header>
      <div className="message-scroll">
        <div className="conversation-date">Conversation history</div>
        {messages.map((message, index) => {
          const mine = message.senderId === user.id;
          const showName = index === 0 || messages[index - 1]?.senderId !== message.senderId;
          return (
            <div className={`message-row ${mine ? "mine" : "theirs"}`} key={message.id}>
              <div className="message-wrap">
                {showName && <span className="sender-name">{mine ? "You" : message.senderName}</span>}
                <div className={`message-bubble ${message.optimistic ? "optimistic" : ""}`}>{message.content}</div>
                <span className="message-meta">{formatTime(message.createdAt)} · {message.status === "read" ? <><CheckCheck size={13} /> Read</> : "Sent"}</span>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <form className="composer" onSubmit={sendMessage}>
        {error && <div className="composer-error">{error}</div>}
        <div><textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a secure message…" rows={2} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} /><button aria-label="Send message"><Send size={18} /></button></div>
        <span>Enter to send · Shift + Enter for a new line</span>
      </form>
    </section>
  );
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}
