import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { api, authApi } from "./lib/api";
import type { User } from "./types";
import { AuditPage } from "./components/AuditPage";
import { Dashboard } from "./components/Dashboard";
import { DocumentsPage } from "./components/DocumentsPage";
import { Login } from "./components/Login";
import { MessagesPage } from "./components/MessagesPage";
import { Sidebar, type Page } from "./components/Sidebar";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState<Page>("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);

  async function loadSession() {
    try {
      const response = await api<{ user: User }>("/api/me");
      setUser(response.user);
    } catch { setUser(null); }
    finally { setLoading(false); }
  }

  useEffect(() => { loadSession(); }, []);

  async function signOut() {
    await authApi.signOut().catch(() => undefined);
    setUser(null);
    setPage("dashboard");
  }

  if (loading) return <div className="loading-screen"><span className="brand-mark">L</span><p>Opening your secure workspace…</p></div>;
  if (!user) return <Login onSignedIn={loadSession} />;

  return (
    <div className="app-shell">
      <Sidebar user={user} page={page} open={menuOpen} onClose={() => setMenuOpen(false)} onNavigate={setPage} onSignOut={signOut} />
      <main className="main-content">
        <button className="mobile-menu" onClick={() => setMenuOpen(true)}><Menu /> Menu</button>
        {page === "dashboard" && <Dashboard user={user} navigate={setPage} />}
        {page === "messages" && <MessagesPage user={user} />}
        {page === "documents" && <DocumentsPage user={user} />}
        {page === "audit" && user.role === "staff" && <AuditPage />}
      </main>
    </div>
  );
}
