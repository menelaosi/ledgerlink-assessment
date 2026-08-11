import { useEffect, useState } from "react";
import { ArrowRight, Clock3 } from "lucide-react";
import { api } from "../lib/api";
import type { DashboardStats, DocumentRequest, Thread, User } from "../types";
import type { Page } from "./Sidebar";
import { icons } from "./Icons";

type Props = { user: User; navigate: (page: Page) => void };

export function Dashboard({ user, navigate }: Props) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [documents, setDocuments] = useState<DocumentRequest[]>([]);

  useEffect(() => {
    Promise.all([
      api<DashboardStats>("/api/dashboard"),
      api<Thread[]>("/api/threads"),
      api<DocumentRequest[]>("/api/documents"),
    ]).then(([nextStats, nextThreads, nextDocuments]) => {
      setStats(nextStats);
      setThreads(nextThreads.slice(0, 3));
      setDocuments(nextDocuments.filter((document) => document.status === "pending").slice(0, 3));
    });
  }, []);

  const cards = [
    { label: "Open conversations", value: stats?.threads ?? "—", icon: icons.messages },
    { label: "Pending documents", value: stats?.pendingDocuments ?? "—", icon: icons.documents },
    { label: "Portal messages", value: stats?.messages ?? "—", icon: icons.archive },
    { label: "Active clients", value: stats?.clients ?? "—", icon: icons.clients },
  ];

  return (
    <div className="page dashboard-page">
      <header className="page-header">
        <div><p className="eyebrow">MONDAY, AUGUST 3</p><h1>Good morning, {user.name.split(" ")[0]}.</h1><p>Here is what needs your attention across the portal.</p></div>
      </header>
      <section className="stat-grid">
        {cards.map((card) => <article className="stat-card" key={card.label}><card.icon /><div><strong>{card.value}</strong><span>{card.label}</span></div></article>)}
      </section>
      <section className="dashboard-grid">
        <article className="panel">
          <div className="panel-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h2>Conversations</h2></div><button className="text-button" onClick={() => navigate("messages")}>View all <ArrowRight size={16} /></button></div>
          <div className="activity-list">
            {threads.map((thread) => <button key={thread.id} onClick={() => navigate("messages")}><div className="avatar small">{thread.clientName.split(" ").map((p) => p[0]).join("")}</div><div><strong>{thread.title}</strong><span>{thread.clientName}</span></div><time>{relativeTime(thread.updatedAt)}</time></button>)}
            {!threads.length && <p className="empty-copy">No conversations yet.</p>}
          </div>
        </article>
        <article className="panel attention-panel">
          <div className="panel-heading"><div><p className="eyebrow">ACTION NEEDED</p><h2>Awaiting review</h2></div></div>
          <div className="document-mini-list">
            {documents.map((document) => <button key={document.id} onClick={() => navigate("documents")}><span className="file-tile"><icons.documents /></span><div><strong>{document.title}</strong><span>{user.role === "staff" ? document.clientName : `Due ${formatDate(document.dueAt)}`}</span></div><Clock3 size={16} /></button>)}
            {!documents.length && <p className="empty-copy">You are all caught up.</p>}
          </div>
        </article>
      </section>
    </div>
  );
}

function relativeTime(value: string) {
  const hours = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 3_600_000));
  return hours < 24 ? `${hours}h` : `${Math.round(hours / 24)}d`;
}

function formatDate(value: string | null) {
  return value ? new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(value)) : "No date";
}
