import { createContext, useContext, useEffect, useState } from "react";
import { enabled } from "../firebase";

const AuthContext = createContext(null);
const demo = { currentUser: null, enabled: false };
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(enabled ? null : demo);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    let unsubscribe;
    function unavailable() {
      if (live) setSession({ ...demo, unavailable: true });
    }
    // The explicit tour and unconfigured builds bypass these imports altogether.
    Promise.all([import("../cloud/account"), import("../cloud/records")])
      .then(([account, records]) => {
        if (!live) return;
        async function register(email, password, name) {
          const { user } = await account.create(email, password);
          const profile = await Promise.allSettled([
            records.forUser(user.uid).saveName(name),
            account.rename(user, name),
          ]);
          return profile.some((result) => result.status === "rejected");
        }
        unsubscribe = account.subscribe((currentUser) => {
          if (live)
            setSession({
              currentUser,
              enabled: true,
              account,
              register,
              records: currentUser ? records.forUser(currentUser.uid) : null,
            });
        }, unavailable);
      })
      .catch(unavailable);
    return () => {
      live = false;
      unsubscribe?.();
    };
  }, []);
  if (!session)
    return (
      <main className="splash">
        <p role="status">Opening InvestMate…</p>
        <a href="/demo" className="text-btn">
          Open the guest demo
        </a>
      </main>
    );
  return (
    <AuthContext.Provider value={session}>{children}</AuthContext.Provider>
  );
}
