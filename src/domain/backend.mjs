// Build-time consent switch. This only controls initialization. Firestore
// rules must independently enforce access for any client of the project.
export function selectBackend(env, host, guestTour = false) {
  const disabled = { enabled: false, emulator: false, settings: null };
  // Explicit guest visits must bypass even a previously persisted sign-in.
  if (guestTour || ![undefined, "", "false"].includes(env.REACT_APP_DEMO_ONLY))
    return disabled;
  // An invalid emulator setting must never fall through to a real project.
  if (![undefined, "", "true", "false"].includes(env.REACT_APP_USE_EMULATORS))
    return disabled;
  const emulator = env.REACT_APP_USE_EMULATORS === "true";
  const settings = emulator
    ? {
        projectId: "demo-investmate",
        appId: "1:1234567890:web:demo-investmate",
        apiKey: "demo-only",
        authDomain: "localhost",
      }
    : {
        apiKey: env.REACT_APP_FIREBASE_API_KEY,
        projectId: env.REACT_APP_FIREBASE_PROJECT_ID,
        authDomain: env.REACT_APP_FIREBASE_AUTH_DOMAIN,
        appId: env.REACT_APP_FIREBASE_APP_ID,
      };
  const enabled =
    Object.values(settings).every(
      (value) =>
        typeof value === "string" && value.length > 0 && value === value.trim(),
    ) &&
    (emulator
      ? ["localhost", "127.0.0.1"].includes(host)
      : settings.projectId === env.REACT_APP_FIRESTORE_RULES_PROJECT);
  return {
    enabled,
    emulator: enabled && emulator,
    settings: enabled ? settings : null,
  };
}
