import { selectBackend } from "./domain/backend.mjs";

export const guestTour = /^\/demo(?:\/|$)/.test(window.location.pathname);
export const { enabled, emulator, settings } = selectBackend(
  import.meta.env,
  window.location.hostname,
  guestTour,
);
