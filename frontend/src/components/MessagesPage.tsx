import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { api } from "../lib/api";
import type { Thread, User } from "../types";
import { ThreadView } from "./ThreadView";

export function MessagesPage({ user }: { user: User }) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selected, setSelected] = useState<Thread | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    api<Thread[]>("/api/threads").then((rows) => {
      setThreads(rows);
      setSelected((current) => current ?? rows[0] ?? null);
    });
  }, []);

  const visible = threads.filter((thread) => `${thread.title} ${thread.clientName}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="page messages-page">
      <header className="page-header compact"><div><p className="eyebrow">SECURE INBOX</p><h1>Messages</h1><p>Keep client conversations organized and private.</p></div></header>
      <div className="inbox-shell">
        <aside className={`thread-list ${selected ? "has-selection" : ""}`}>
          <div className="thread-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search conversations" /></div>
          <div className="thread-list-label">ALL CONVERSATIONS <span>{visible.length}</span></div>
          {visible.map((thread) => (
            <button key={thread.id} className={selected?.id === thread.id ? "selected" : ""} onClick={() => setSelected(thread)}>
              <div className="avatar small">{thread.clientName.split(" ").map((part) => part[0]).join("")}</div>
              <div><strong>{thread.clientName}</strong><span>{thread.title}</span></div>
              {thread.unreadCount > 0 && <i>{thread.unreadCount}</i>}
            </button>
          ))}
        </aside>
        {selected ? (
          <ThreadView
            key={selected.id}
            thread={selected}
            user={user}
            onRead={(threadId) => setThreads((current) => current.map((t) => t.id === threadId ? { ...t, unreadCount: 0 } : t))}
          />
        ) : <div className="empty-state"><h2>Select a conversation</h2><p>Choose a thread to view its secure message history.</p></div>}
      </div>
    </div>
  );
}
