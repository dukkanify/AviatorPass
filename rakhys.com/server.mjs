import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
const port = Number(process.env.PORT || 4173);

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function safeJoin(rel) {
  const decoded = decodeURIComponent(rel.split("?")[0]);
  const file = path.normalize(path.join(root, decoded));
  if (!file.startsWith(root)) return null;
  return file;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  if (url.pathname === "/") {
    res.writeHead(307, { Location: "/ar/" });
    res.end();
    return;
  }

  let file = safeJoin(url.pathname);
  if (!file) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad path");
    return;
  }

  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!url.pathname.endsWith("/")) {
      res.writeHead(308, { Location: url.pathname + "/" + url.search });
      res.end();
      return;
    }
    file = path.join(file, "index.html");
  }

  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<!doctype html><meta charset=utf-8><title>404</title><p>Page not found.</p>");
    return;
  }

  const ext = path.extname(file).toLowerCase();
  let type = types[ext] || "application/octet-stream";
  const fd = fs.openSync(file, "r");
  const head = Buffer.alloc(16);
  const n = fs.readSync(fd, head, 0, 16, 0);
  fs.closeSync(fd);
  const magic = head.subarray(0, n).toString("latin1");
  if (magic.startsWith("RIFF") && head.subarray(8, 12).toString() === "WEBP") type = "image/webp";
  else if (head[0] === 0x89 && head[1] === 0x50) type = "image/png";
  else if (head[0] === 0xff && head[1] === 0xd8) type = "image/jpeg";
  else if (magic.includes("<svg") || magic.includes("<?xml")) type = "image/svg+xml";
  res.writeHead(200, {
    "Content-Type": type,
    "Cache-Control": "no-cache",
  });
  fs.createReadStream(file).pipe(res);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Rakhys clone at http://127.0.0.1:${port}/ar/`);
});
