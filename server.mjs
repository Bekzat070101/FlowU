import { createServer } from "node:http";
import { isIP } from "node:net";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import worker from "./dist/server/index.js";
import { openDatabase, workerDatabase } from "./sqlite.mjs";

const hostname = process.env.FLOWU_HOST || "127.0.0.1";
const port = Number(process.env.FLOWU_PORT || 3000);
const publicUrl = new URL(process.env.FLOWU_ORIGIN || `http://127.0.0.1:${port}`);
const trustProxy = process.env.FLOWU_TRUST_PROXY === "1";

if (!Number.isInteger(port) || port < 1 || port > 65535 ||
    !["http:", "https:"].includes(publicUrl.protocol) || publicUrl.href !== `${publicUrl.origin}/`) {
  throw new Error("请在 .env 中填写有效的 FLOWU_PORT 和站点根地址 FLOWU_ORIGIN。");
}

const database = openDatabase();
const env = { ...process.env, DB: workerDatabase(database) };

function verifiedClientAddress(request) {
  const peer = request.socket.remoteAddress || "unknown";
  // Caddy replaces untrusted forwarded addresses. Read its header only on the local hop.
  const forwarded = request.headers["x-forwarded-for"];
  if (trustProxy && ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(peer) && typeof forwarded === "string") {
    const lastAddress = forwarded.split(",").at(-1).trim();
    if (isIP(lastAddress)) return lastAddress;
  }
  return peer;
}

const server = createServer({ requestTimeout: 30_000, headersTimeout: 15_000 }, async (incoming, outgoing) => {
  try {
    const target = new URL(incoming.url || "/", publicUrl);
    if (target.origin !== publicUrl.origin) {
      outgoing.writeHead(400).end();
      return;
    }
    const headers = new Headers(incoming.headers);
    headers.set("CF-Connecting-IP", verifiedClientAddress(incoming));
    const method = incoming.method || "GET";
    const options = { method, headers };
    if (method !== "GET" && method !== "HEAD") {
      options.body = Readable.toWeb(incoming);
      options.duplex = "half";
    }
    const response = await worker.fetch(new Request(target, options), env);
    for (const [name, value] of response.headers) {
      if (name !== "set-cookie") outgoing.setHeader(name, value);
    }
    const cookies = response.headers.getSetCookie();
    if (cookies.length) outgoing.setHeader("Set-Cookie", cookies);
    outgoing.statusCode = response.status;
    if (response.body && method !== "HEAD") await pipeline(Readable.fromWeb(response.body), outgoing);
    else outgoing.end();
  } catch (error) {
    if (outgoing.destroyed) return;
    console.error("FlowU Node request failed", error.name);
    if (outgoing.headersSent) outgoing.destroy();
    else outgoing.writeHead(500, { "Content-Type": "application/json; charset=utf-8" }).end(JSON.stringify({error:"服务暂时不可用，请稍后再试。"}));
  }
});

server.listen(port, hostname, () => console.log(`FlowU is listening on ${hostname}:${port} for ${publicUrl.origin}`));
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, () => server.close(() => database.close()));
}
