import { useEffect, useState } from "react";
import { Check, Clock3, FileText, X } from "lucide-react";
import { api } from "../lib/api";
import type { DocumentRequest, User } from "../types";

export function DocumentsPage({ user }: { user: User }) {
  const [documents, setDocuments] = useState<DocumentRequest[]>([]);
  const [filter, setFilter] = useState<"all" | DocumentRequest["status"]>("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  function load() { api<DocumentRequest[]>("/api/documents").then(setDocuments); }
  useEffect(load, []);

  async function respond(document: DocumentRequest, action: "approve" | "reject") {
    setBusy(document.id);
    setError("");
    try {
      await api(`/api/documents/${document.id}/${action}`, { method: "POST" });
      load();
    } catch {
      setError("The document response could not be saved. Please try again.");
    } finally { setBusy(null); }
  }

  const visible = documents.filter((document) => filter === "all" || document.status === filter);
  return (
    <div className="page documents-page">
      <header className="page-header compact"><div><p className="eyebrow">REVIEW CENTER</p><h1>Documents</h1><p>Track requests, decisions, and due dates in one place.</p></div></header>
      <div className="filter-tabs">
        {(["all", "pending", "approved", "rejected"] as const).map((status) => <button className={filter === status ? "active" : ""} onClick={() => setFilter(status)} key={status}>{status[0].toUpperCase() + status.slice(1)} <span>{status === "all" ? documents.length : documents.filter((document) => document.status === status).length}</span></button>)}
      </div>
      {error && <div className="page-error">{error}</div>}
      <section className="document-grid">
        {visible.map((document) => (
          <article className="document-card" key={document.id}>
            <div className="document-card-top"><span className="file-tile large"><FileText /></span><StatusBadge status={document.status} /></div>
            <p className="eyebrow">{user.role === "staff" ? document.clientName.toUpperCase() : "TAX DOCUMENT"}</p>
            <h2>{document.title}</h2>
            <p>{document.description}</p>
            <div className="due-line"><Clock3 size={15} /><span>{document.status === "pending" ? `Due ${formatDate(document.dueAt)}` : `Responded ${formatDate(document.respondedAt)}`}</span></div>
            {user.role === "client" && document.status === "pending" && <div className="document-actions"><button className="approve-button" disabled={busy === document.id} onClick={() => respond(document, "approve")}><Check /> Approve</button><button className="reject-button" disabled={busy === document.id} onClick={() => respond(document, "reject")}><X /> Reject</button></div>}
          </article>
        ))}
      </section>
      {!visible.length && <div className="empty-state"><h2>No documents here</h2><p>There are no requests matching this status.</p></div>}
    </div>
  );
}

function StatusBadge({ status }: { status: DocumentRequest["status"] }) {
  return <span className={`status-badge ${status}`}>{status === "approved" ? <Check /> : status === "rejected" ? <X /> : <Clock3 />}{status}</span>;
}

function formatDate(value: string | null) {
  return value ? new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value)) : "not set";
}
