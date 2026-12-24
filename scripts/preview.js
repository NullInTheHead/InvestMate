// Serve only files in a finished Vite build, the declared SPA routes and the
// read-only endpoint. This local test harness has no cloud admin privileges.
const { createServer } = require("node:http");
const { readdirSync, createReadStream } = require("node:fs");
const { join, extname } = require("node:path");
const { rewrites } = require("../vercel.json");
const quotes = require("../api/quotes");

const base = join(
  __dirname,
  "..",
  process.env.REACT_APP_USE_EMULATORS === "true" ? "build-emulator" : "build",
);
const files = new Set(
  readdirSync(base, { recursive: true }).map(
    (name) => "/" + name.replaceAll("\\", "/"),
  ),
);
const routes = new Set(["/", ...rewrites.map((rule) => rule.source)]);
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".json": "application/json",
};
const port = Number(process.env.PORT || 4381);

createServer((req, res) => {
  const { pathname } = new URL(req.url, "http://127.0.0.1");
  if (pathname === "/api/quotes") return quotes(req, res);
  const guestPath = pathname.startsWith("/demo/") && routes.has("/demo/:path*");
  const file = routes.has(pathname) || guestPath ? "/index.html" : pathname;
  const type = types[extname(file)];
  if (!type || !files.has(file) || !["GET", "HEAD"].includes(req.method)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
  createReadStream(join(base, file))
    .on("error", () => res.destroy())
    .pipe(res);
}).listen(port, "127.0.0.1", () =>
  console.log("Preview on http://127.0.0.1:" + port),
);
