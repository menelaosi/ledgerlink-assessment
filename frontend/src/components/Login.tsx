import { useState, type FormEvent } from "react";
import { FileCheck2, LockKeyhole } from "lucide-react";
import { authApi } from "../lib/api";

type Props = { onSignedIn: () => Promise<void> };

export function Login({ onSignedIn }: Props) {
  const [email, setEmail] = useState("amelia@northstar.test");
  const [password, setPassword] = useState("Welcome123!");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await authApi.signIn(email, password);
      await onSignedIn();
    } catch {
      setError("We couldn't sign you in. Check your email and password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell">
      <section className="login-story">
        <div className="brand brand-light"><span className="brand-mark">L</span> LedgerLink</div>
        <div className="story-copy">
          <p className="eyebrow">CLIENT COLLABORATION, SIMPLIFIED</p>
          <h1>The calm center of your client work.</h1>
          <p>Secure conversations, document decisions, and a dependable record, together in one focused portal.</p>
        </div>
        <div className="trust-note"><LockKeyhole size={17} /> Protected workspace for accounting professionals</div>
      </section>
      <section className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div className="login-icon"><FileCheck2 /></div>
          <p className="eyebrow">WELCOME BACK</p>
          <h2>Sign in to your portal</h2>
          <p className="muted">Use your firm or client account to continue.</p>
          <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button full" disabled={busy}>{busy ? "Signing in…" : "Sign in securely"}</button>
          <div className="demo-note">
            <strong>Assessment account</strong>
            <span>All seeded users share password <code>Welcome123!</code></span>
          </div>
        </form>
      </section>
    </main>
  );
}
