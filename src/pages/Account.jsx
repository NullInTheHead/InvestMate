import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  signOut,
  updatePassword,
  updateProfile,
} from "firebase/auth";
import { LogOut } from "lucide-react";
import { auth, db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { loadName, saveName, saveFeedback } from "../domain/repository.mjs";

function AccountForm({ title, action, submit, children }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  async function run(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      setMessage(await submit());
      setFailed(false);
    } catch (e) {
      setFailed(true);
      setMessage(
        e.code === "auth/invalid-credential" || e.code === "auth/wrong-password"
          ? "Check your current password."
          : e.code === "auth/weak-password"
            ? "Choose a stronger password."
            : "Couldn’t save. Check your connection and permissions, then try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card account-form">
      <h2>{title}</h2>
      <form onSubmit={run} onChange={() => setMessage("")}>
        <fieldset disabled={busy} className="stack">
          {children}
          {message && (
            <p role="status" className={failed ? "form-error" : "positive"}>
              {message}
            </p>
          )}
          <button type="submit" className="button primary">
            {busy ? "Saving…" : action}
          </button>
        </fieldset>
      </form>
    </section>
  );
}

export default function Account() {
  const { currentUser: user } = useAuth();
  const { state } = useLocation();
  const [name, setName] = useState(user.displayName || "");
  const [warning, setWarning] = useState(
    state?.incomplete
      ? "Your account was created. Save your name again to finish your profile."
      : "",
  );
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [feedback, setFeedback] = useState("");
  const [edited, setEdited] = useState(false);
  useEffect(() => {
    if (edited) return;
    let live = true;
    loadName(db, user.uid)
      .then((value) => {
        if (live && value) setName(value);
      })
      .catch(() => {
        if (live)
          setWarning(
            "We couldn’t read your stored name. Check your connection and profile access.",
          );
      });
    return () => {
      live = false;
    };
  }, [user.uid, edited]);
  async function profile() {
    await saveName(db, user.uid, name);
    try {
      await updateProfile(user, { displayName: name.trim() });
    } catch {
      return "Name stored in your profile. The sign-in display name couldn’t be updated.";
    }
    setWarning("");
    setName(name.trim());
    return "Profile saved.";
  }
  async function changePassword() {
    await reauthenticateWithCredential(
      user,
      EmailAuthProvider.credential(user.email, current),
    );
    await updatePassword(user, password);
    setCurrent("");
    setPassword("");
    return "Password updated.";
  }
  async function sendFeedback() {
    await saveFeedback(db, user.uid, feedback);
    setFeedback("");
    return "Feedback submitted.";
  }
  async function logout() {
    try {
      await signOut(auth);
    } catch {
      setWarning("Couldn’t sign out. Please try again.");
    }
  }
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Account</h1>
          <p className="scope email">{user.email}</p>
        </div>
        <button className="button subtle" onClick={logout}>
          <LogOut size={16} />
          Sign out
        </button>
      </div>
      {warning && (
        <p className="notice" role="status">
          {warning}
        </p>
      )}
      <div className="account-grid">
        <AccountForm title="Profile" action="Save profile" submit={profile}>
          <label>
            Full name
            <input
              autoComplete="name"
              required
              pattern={".*\\S.*"}
              title="Enter a name"
              maxLength={80}
              value={name}
              onChange={(event) => {
                setEdited(true);
                setName(event.target.value);
              }}
            />
          </label>
          <p className="muted">
            Your trades and alerts belong to this account.{" "}
            <Link to="/privacy">Review data storage</Link>.
          </p>
        </AccountForm>
        <AccountForm
          title="Change password"
          action="Update password"
          submit={changePassword}
        >
          <label>
            Current password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
            />
          </label>
          <label>
            New password
            <input
              type="password"
              required
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
        </AccountForm>
        <AccountForm
          title="Feedback"
          action="Send feedback"
          submit={sendFeedback}
        >
          <label>
            Message
            <textarea
              required
              maxLength={1000}
              rows={4}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
            />
          </label>
          <p className="muted">
            Sent with your account ID. Leave out passwords and financial
            details.
          </p>
        </AccountForm>
      </div>
    </>
  );
}
