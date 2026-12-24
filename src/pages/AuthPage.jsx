import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { auth, db } from "../firebase";
import { saveName } from "../domain/repository.mjs";
import { useAuth } from "../context/AuthContext";

const errors = {
  "auth/invalid-email": "Enter a valid email address.",
  "auth/email-already-in-use":
    "An account already uses this address. Try signing in.",
  "auth/weak-password": "Choose a stronger password.",
  "auth/network-request-failed": "Check your connection and try again.",
  "auth/too-many-requests":
    "Too many attempts. Wait a moment before trying again.",
};

export default function AuthPage() {
  const { currentUser, enabled } = useAuth();
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  if (currentUser && !busy) return <Navigate replace to="/account" />;
  async function submit(event) {
    event.preventDefault();
    if (signup && !name.trim()) {
      setError("Enter your full name.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (signup) {
        const { user } = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        const profile = await Promise.allSettled([
          saveName(db, user.uid, name),
          updateProfile(user, { displayName: name.trim() }),
        ]);
        const incomplete = profile.some(
          (result) => result.status === "rejected",
        );
        navigate("/account", { replace: true, state: { incomplete } });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        navigate("/portfolio", { replace: true });
      }
    } catch (e) {
      setError(
        errors[e.code] ||
          (signup
            ? "Sign-up unavailable. Check your details or try again later."
            : "Couldn’t sign in. Check your email and password or try again later."),
      );
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <section className="card auth-card">
        <img src="/brand.svg" width="42" height="42" alt="" />
        <h1>
          {!enabled
            ? "Demo mode"
            : signup
              ? "Create your account"
              : "Welcome back"}
        </h1>
        <p className="muted">
          {enabled
            ? "Your account starts with a separate, empty paper portfolio. Demo trades stay in this browser."
            : "This build has no account connection. You can still explore and edit the sample portfolio."}
        </p>
        {enabled && (
          <>
            <form onSubmit={submit}>
              <fieldset disabled={busy} className="stack">
                {signup && (
                  <label>
                    Full name
                    <input
                      type="text"
                      autoComplete="name"
                      required
                      maxLength={80}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </label>
                )}
                <label>
                  Email address
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    autoComplete={signup ? "new-password" : "current-password"}
                    minLength={signup ? 8 : undefined}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </label>
                {signup && (
                  <span className="muted">Use at least 8 characters.</span>
                )}
                {error && (
                  <p role="alert" className="form-error">
                    {error}
                  </p>
                )}
                <button type="submit" className="button primary">
                  {busy
                    ? "Please wait…"
                    : signup
                      ? "Create account"
                      : "Sign in"}
                </button>
              </fieldset>
            </form>
            <button
              className="text-btn"
              disabled={busy}
              onClick={() => {
                setSignup(!signup);
                setPassword("");
                setError("");
              }}
            >
              {signup
                ? "Already registered? Sign in"
                : "New to InvestMate? Create account"}
            </button>
          </>
        )}
        <Link className="muted" to="/">
          Continue with the demo
        </Link>
      </section>
    </div>
  );
}
