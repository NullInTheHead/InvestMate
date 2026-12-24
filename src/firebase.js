import { selectBackend } from "./domain/backend.mjs";

export const { enabled, emulator, settings } = selectBackend(
  import.meta.env,
  window.location.hostname,
);
