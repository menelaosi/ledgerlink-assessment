import type { User } from "../types";
import { icons } from "./Icons";

export type Page = "dashboard" | "messages" | "documents" | "audit";

type Props = {
  user: User;
  page: Page;
  open: boolean;
  onNavigate: (page: Page) => void;
  onClose: () => void;
  onSignOut: () => void;
};

const navigation: { page: Page; label: string; icon: typeof icons.dashboard; staffOnly?: boolean }[] = [
  { page: "dashboard", label: "Overview", icon: icons.dashboard },
  { page: "messages", label: "Messages", icon: icons.messages },
  { page: "documents", label: "Documents", icon: icons.documents },
  { page: "audit", label: "Audit trail", icon: icons.audit, staffOnly: true },
];

export function Sidebar({ user, page, open, onNavigate, onClose, onSignOut }: Props) {
  return (
    <>
      {open && <button className="sidebar-scrim" onClick={onClose} aria-label="Close navigation" />}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="sidebar-brand"><span className="brand-mark">L</span><span>LedgerLink<small>CLIENT PORTAL</small></span></div>
        <button className="mobile-close" onClick={onClose}><icons.close /></button>
        <nav>
          <p className="nav-heading">WORKSPACE</p>
          {navigation.filter((item) => !item.staffOnly || user.role === "staff").map((item) => (
            <button key={item.page} className={page === item.page ? "active" : ""} onClick={() => { onNavigate(item.page); onClose(); }}>
              <item.icon size={19} /> {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="avatar">{user.name.split(" ").map((part) => part[0]).join("")}</div>
          <div><strong>{user.name}</strong><span>{user.role === "staff" ? "Firm staff" : "Client"}</span></div>
          <button onClick={onSignOut} title="Sign out">↗</button>
        </div>
      </aside>
    </>
  );
}
