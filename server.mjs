import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
process.umask(0o077);
let inFlight = 0;
const token = randomBytes(32).toString("hex"),
  host = "127.0.0.1:7421";
const db = new DatabaseSync(process.env.LORE_DB || "memories.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS memories (id INTEGER PRIMARY KEY, title TEXT, url TEXT UNIQUE, note TEXT, vector TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP)",
);
const home = readFileSync(
  new URL("./index.html", import.meta.url),
  "utf8",
).replace("TOKEN", token);
async function embed(input) {
  if (process.env.LORE_OFFLINE === "1") throw Error("Local embedding disabled");
  const r = await fetch("http://127.0.0.1:11434/api/embed", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "all-minilm", input: input.slice(0, 800) }),
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw Error();
  const a = (await r.json()).embeddings[0];
  if (
    !Array.isArray(a) ||
    !a.length ||
    a.length > 8192 ||
    !a.every(Number.isFinite)
  )
    throw Error();
  const norm = Math.hypot(...a);
  if (!Number.isFinite(norm) || !norm) throw Error();
  return a.map((v) => v / norm);
}
async function api(path, { title, url, note, q, id }) {
  if (path === "/save") {
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 180 ||
      typeof note !== "string" ||
      note.length > 2000 ||
      typeof url !== "string" ||
      url.length > 4096
    )
      throw Error();
    let u = new URL(url);
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password)
      throw Error();
    const v = await embed(title + " " + note).catch(() => null);
    db.prepare(
      "INSERT INTO memories(title,url,note,vector) VALUES(?,?,?,?) ON CONFLICT(url) DO UPDATE SET title=excluded.title,note=excluded.note,vector=excluded.vector",
    ).run(title, u.href, note, v ? JSON.stringify(v) : null);
    return { indexed: !!v };
  }
  if (path === "/delete") {
    if (!Number.isSafeInteger(id) || id < 1) throw Error();
    db.prepare("DELETE FROM memories WHERE id=?").run(id);
    return {};
  }
  if (path !== "/find" || typeof q !== "string" || q.length > 500)
    throw Error();
  let vec = q ? await embed(q).catch(() => null) : null;
  if (!q) {
    const rows = db
      .prepare(
        "SELECT id,title,url,note,created,vector IS NOT NULL AS indexed FROM memories ORDER BY id DESC LIMIT 60",
      )
      .all();
    return { mode: "Latest saves", rows };
  }
  const rows = [];
  for (const { vector, ...row } of db
    .prepare("SELECT * FROM memories ORDER BY id DESC")
    .iterate()) {
    let words = (row.title + " " + row.url + " " + row.note).toLowerCase();
    let v = vector && JSON.parse(vector);
    let score =
      vec && v && v.length === vec.length
        ? v.reduce((s, x, i) => s + x * vec[i], 0)
        : 0;
    if (q && words.includes(q.toLowerCase())) score += 1;
    if (score <= 0.12) continue;
    if (rows.length === 60 && score <= rows.at(-1).score) continue;
    rows.push({ ...row, score, indexed: !!v });
    rows.sort((a, b) => b.score - a.score);
    if (rows.length > 60) rows.pop();
  }
  return { mode: vec ? "Meaning + keywords" : "Keywords only", rows };
}
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  );
  if (req.headers.host !== host) {
    res.writeHead(403).end();
    return;
  }
  if (req.method === "GET" && ["/", "/app.js"].includes(req.url)) {
    res.setHeader(
      "Content-Type",
      req.url === "/"
        ? "text/html; charset=utf-8"
        : "text/javascript; charset=utf-8",
    );
    res.end(
      req.url === "/"
        ? home
        : readFileSync(new URL("./app.js", import.meta.url)),
    );
    return;
  }
  if (
    req.method !== "POST" ||
    req.headers.origin !== "http://" + host ||
    req.headers["x-lore"] !== token
  ) {
    res.writeHead(403).end();
    return;
  }
  if (inFlight >= 4) {
    res.writeHead(429, { "Retry-After": "2" }).end();
    return;
  }
  inFlight++;
  try {
    let raw = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 16000) throw Error();
    }
    let result = await api(req.url, JSON.parse(raw));
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(result));
  } catch {
    res.writeHead(400).end();
  } finally {
    inFlight--;
  }
}).listen(7421, "127.0.0.1", () => console.log("Lore / http://" + host));
