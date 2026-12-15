import { useState } from "react";
import ResidentComplaint from "./ResidentComplaint";
import "./App.css";
import ManagerDashboard from "./ManagerDashboard";
import { API_BASE } from "./api";

async function getResponseData(response, fallback) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = data.detail || Object.entries(data)
      .map(([field, messages]) => `${field}: ${Array.isArray(messages) ? messages.join(", ") : messages}`)
      .join("; ");
    throw new Error(details || fallback);
  }
  return data;
}

function App() {
  const [session, setSession] = useState(null);
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const username = formData.get("username");
    const password = formData.get("password");

    try {
      if (mode === "register") {
        if (password !== formData.get("confirmPassword")) {
          throw new Error("Passwords do not match.");
        }

        const registrationResponse = await fetch(`${API_BASE}/api/register/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username,
            email: formData.get("email"),
            password,
          }),
        });
        await getResponseData(registrationResponse, "Could not create your account.");
      }

      const loginResponse = await fetch(`${API_BASE}/api/token/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const tokens = await getResponseData(loginResponse, "Sign in failed.");

      const userResponse = await fetch(`${API_BASE}/api/me/`, {
        headers: { Authorization: `Bearer ${tokens.access}` },
      });
      const user = await getResponseData(userResponse, "Could not load your account.");

      setSession({
        accessToken: tokens.access,
        refreshToken: tokens.refresh,
        user,
      });
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    setSession(null);
    setMode("login");
    setError("");
  }

  if (session) {
    const isAdmin = ["admin", "manager"].includes(session.user.role);
    return (
      <>
        <header className="topbar">
          <a className="brand" href="/">CivicPulse</a>
          <span className="workspace-label">Community services</span>
          <div className="account">
            <span>
              {session.user.username} <span className="role-tag">{isAdmin ? "Admin" : "Resident"}</span>
            </span>
            <button className="button-secondary" onClick={handleLogout}>Log out</button>
          </div>
        </header>
        {isAdmin
          ? <ManagerDashboard accessToken={session.accessToken} />
          : <ResidentComplaint accessToken={session.accessToken} />}
      </>
    );
  }

  const isRegistering = mode === "register";
  return (
    <>
      <header className="topbar">
        <a className="brand" href="/">CivicPulse</a>
        <span className="workspace-label">Community services</span>
      </header>
      <main className="auth-layout">
        <section className="auth-hero">
          <p className="eyebrow">A BETTER WAY TO BE HEARD</p>
          <h1>Stronger communities start with listening.</h1>
          <p>
            CivicPulse brings residents and local teams together to report
            neighborhood concerns and follow them through to resolution.
          </p>
          <ul className="auth-benefits">
            <li><span>01</span> Submit a clear, detailed report</li>
            <li><span>02</span> Keep track of progress and updates</li>
            <li><span>03</span> Help improve the place you call home</li>
          </ul>
          <div className="hero-note">
            <span className="hero-note-mark">C</span>
            <span>Community concerns, handled with care.</span>
          </div>
        </section>

        <section className="auth-card">
          <p className="eyebrow">{isRegistering ? "GET STARTED" : "RESIDENT & STAFF PORTAL"}</p>
          <h2>{isRegistering ? "Create your account" : "Welcome back"}</h2>
          <p className="intro">
            {isRegistering
              ? "Create an account to report local issues and follow their progress."
              : "Sign in to report an issue or review community complaints."}
          </p>

          <form onSubmit={handleSubmit}>
            <label>
              Username
              <input name="username" autoComplete="username" required maxLength="150" />
            </label>

            {isRegistering && (
              <label>
                Email <span className="optional">(optional)</span>
                <input name="email" type="email" autoComplete="email" />
              </label>
            )}

            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete={isRegistering ? "new-password" : "current-password"}
                minLength={isRegistering ? 8 : undefined}
                required
              />
            </label>

            {isRegistering && (
              <label>
                Confirm password
                <input name="confirmPassword" type="password" autoComplete="new-password" minLength="8" required />
              </label>
            )}

            <button className="button-primary auth-submit" type="submit" disabled={loading}>
              {loading
                ? (isRegistering ? "Creating account..." : "Signing in...")
                : (isRegistering ? "Create account" : "Sign in")}
            </button>
          </form>

          {error && <p className="error-message" role="alert">{error}</p>}

          <p className="auth-switch">
            {isRegistering ? "Already have an account?" : "New to CivicPulse?"}{" "}
            <button
              className="text-button"
              type="button"
              onClick={() => {
                setMode(isRegistering ? "login" : "register");
                setError("");
              }}
            >
              {isRegistering ? "Sign in" : "Create an account"}
            </button>
          </p>
        </section>
      </main>
      <footer className="footer-note">
        Administrator accounts are created by the site administrator.
      </footer>
    </>
  );
}

export default App;
