import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(
    auth ? null : { currentUser: null, enabled: false },
  );
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(
      auth,
      (currentUser) => setSession({ currentUser, enabled: true }),
      () => setSession({ currentUser: null, enabled: false }),
    );
  }, []);
  if (!session)
    return (
      <p className="splash" role="status">
        Opening InvestMate…
      </p>
    );
  return (
    <AuthContext.Provider value={session}>{children}</AuthContext.Provider>
  );
}
