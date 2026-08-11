import { useEffect, useState } from "react";
import { CheckCircle2, Eye, FileClock, ShieldCheck } from "lucide-react";
import { api } from "../lib/api";
import type { AuditLog } from "../types";

export function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  useEffect(() => { api<AuditLog[]>("/api/audit-logs").then(setLogs); }, []);
  return (
    <div className="page audit-page">
      <header className="page-header compact"><div><p className="eyebrow">COMPLIANCE RECORD</p><h1>Audit trail</h1><p>An immutable record of sensitive actions in your firm workspace.</p></div><div className="verified-pill"><ShieldCheck /> Append-only log</div></header>
      <section className="audit-panel">
        <div className="audit-head"><span>EVENT</span><span>DETAILS</span><span>DATE &amp; TIME</span></div>
        {logs.map((log) => {
          const Icon = log.eventType === "message.read" ? Eye : log.eventType.includes("approved") ? CheckCircle2 : FileClock;
          return <article className="audit-row" key={log.id}><div className="audit-event"><span><Icon /></span><div><strong>{humanize(log.eventType)}</strong><small>by user {log.userId.slice(0, 8)}</small></div></div><code>{summarize(log.eventType, log.payload)}</code><time>{formatDate(log.timestamp)}</time></article>;
        })}
        {!logs.length && <div className="empty-state"><h2>No recorded events</h2><p>Critical activity will appear here as it occurs.</p></div>}
      </section>
    </div>
  );
}

function humanize(value: string) { return value.split(".").map((part) => part[0].toUpperCase() + part.slice(1)).join(" "); }
function summarize(eventType: string, payload: Record<string, unknown>) {
  if (eventType.startsWith("document.")) {
    const [documentId, documentTitle, status] = Object.values(payload);
    return `${documentTitle} · ${status} · ${documentId}`;
  }
  return Object.entries(payload).slice(0, 2).map(([key, value]) => `${key}: ${Array.isArray(value) ? `${value.length} items` : value}`).join(" · ") || "No metadata";
}
function formatDate(value: string) { return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value)); }
