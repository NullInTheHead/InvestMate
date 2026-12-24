import { createRequire } from "node:module";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Exercise the same CommonJS function locally and on Vercel. The browser only
// imports the shared ES modules, never the Node handler or its dependencies.
const quotes = createRequire(import.meta.url)("./api/quotes.js");
function attachQuotes(server) {
  server.middlewares.use((req, res, next) => {
    if (new URL(req.url, "http://localhost").pathname === "/api/quotes")
      return quotes(req, res);
    next();
  });
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: "investmate-quotes",
      configureServer: attachQuotes,
      configurePreviewServer: attachQuotes,
    },
  ],
  envPrefix: [
    "REACT_APP_FIREBASE_API_KEY",
    "REACT_APP_FIREBASE_PROJECT_ID",
    "REACT_APP_FIREBASE_AUTH_DOMAIN",
    "REACT_APP_FIREBASE_APP_ID",
    "REACT_APP_FIRESTORE_RULES_PROJECT",
    "REACT_APP_USE_EMULATORS",
    "REACT_APP_DEMO_ONLY",
  ],
  server: { host: "127.0.0.1" },
  build: { outDir: "build" },
});
