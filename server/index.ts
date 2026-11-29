import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";
import { points, spawn, walkable, within, type Player, type ServerMessage } from "../src/shared.js";

type Profile = { name: string; food: number };
type Session = { profile: Profile; token: string; player: Player; lastMove: number; lastChat: number };
const profileFile = resolve(process.env.DATA_FILE || ".data/players.json");
const profiles = new Map<string, Profile>(existsSync(profileFile) ? Object.entries(JSON.parse(readFileSync(profileFile, "utf8"))) : []);
function save() {
  mkdirSync(dirname(profileFile), { recursive: true });
  writeFileSync(profileFile + ".tmp", JSON.stringify(Object.fromEntries(profiles)), { mode: 0o600 });
  renameSync(profileFile + ".tmp", profileFile);
}
let collectedAt = 0;
const clients = new Map<WebSocket, Session>();
const send = (socket: WebSocket, message: ServerMessage) => {
  if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 64_000) socket.send(JSON.stringify(message));
};
const inventory = (ws: WebSocket, profile: Profile) => send(ws, { type: "inventory", food: profile.food, pickedUp: Date.now() < collectedAt + 30_000 });
const types: Record<string,string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const web = createServer((req, res) => {
  const path = req.url?.split("?")[0] || "/";
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (path === "/healthz") { res.writeHead(200, { "Content-Type": "text/plain" }); res.end("ok"); return; }
  if (path !== "/" && !/^\/assets\/[\w.-]+\.(js|css)$/.test(path)) { res.writeHead(404); res.end(); return; }
  const file = path === "/" ? resolve("dist/index.html") : resolve("dist/assets", basename(path));
  if (!existsSync(file)) { res.writeHead(503); res.end("Run npm run build first."); return; }
  res.writeHead(200, { "Content-Type": types[file.slice(file.lastIndexOf("."))], "Content-Length": statSync(file).size });
  createReadStream(file).pipe(res);
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
web.on("upgrade", (req, socket, head) => {
  const allowed = process.env.GAME_ORIGIN;
  if (req.url !== "/ws" || !req.headers.origin || (allowed ? req.headers.origin !== allowed : originHost(req.headers.origin) !== req.headers.host) || wss.clients.size >= 50) { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, ws => wss.emit("connection", ws));
});
function originHost(origin: string) { try { return new URL(origin).host; } catch { return ""; } }
wss.on("connection", (ws: WebSocket) => {
  let count = 0;
  let windowStart = Date.now();
  const joinDeadline = setTimeout(() => { if (!clients.has(ws)) ws.close(); }, 5000);
  ws.on("error", () => ws.terminate());
  ws.on("close", () => { clearTimeout(joinDeadline); clients.delete(ws); });
  ws.on("message", raw => {
    const now = Date.now();
    if (now - windowStart > 1000) { windowStart = now; count = 0; }
    if (++count > 35) { ws.close(1008, "Message rate exceeded"); return; }
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg !== "object") return;
    const session = clients.get(ws);
    if (!session) {
      if (msg.type !== "join" || typeof msg.name !== "string") return;
      const name = msg.name.trim().slice(0, 24);
      if (!name) return;
      const oldToken = typeof msg.token === "string" && profiles.has(msg.token) ? msg.token : undefined;
      const token = oldToken || randomBytes(24).toString("base64url");
      const profile = profiles.get(token) || { name, food: 0 };
      for (const [other, existing] of clients) if (existing.token === token) { clients.delete(other); other.close(1008, "Session replaced"); }
      profiles.set(token, profile);
      const player: Player = { id: randomUUID(), name: profile.name, ...spawn, zone: "street" };
      clients.set(ws, { profile, token, player, lastMove: now, lastChat: 0 });
      send(ws, { type: "ready", id: player.id, token });
      inventory(ws, profile);
      return;
    }
    const { player, profile } = session;
    if (msg.type === "move") {
      if (!Number.isFinite(msg.x) || !Number.isFinite(msg.z)) return;
      const distance = Math.hypot(msg.x - player.x, msg.z - player.z);
      const maxStep = 5.5 * Math.min(0.35, (now - session.lastMove) / 1000) + 0.08;
      if (distance <= maxStep && walkable(player.zone, msg.x, msg.z)) { player.x = msg.x; player.z = msg.z; session.lastMove = now; }
    }
    if (msg.type === "chat" && typeof msg.text === "string" && now - session.lastChat > 850) {
      const text = msg.text.trim().slice(0, 140);
      if (!text) return;
      session.lastChat = now;
      for (const [other, s] of clients) if (s.player.zone === player.zone && within(player, s.player, 12)) send(other, { type: "chat", name: player.name, text });
    }
    if (msg.type !== "interact") return;
    if (player.zone === "apartment" && within(player, points.exit)) Object.assign(player, points.door, { zone: "street" });
    else if (player.zone === "street" && within(player, points.door)) Object.assign(player, { x: 0, z: 3.75, zone: "apartment" });
    else if (player.zone === "street" && within(player, points.food) && now >= collectedAt + 30_000) {
      profile.food++;
      try { save(); } catch { profile.food--; send(ws, { type: "notice", text: "Couldn't save the pickup. Try again." }); return; }
      collectedAt = now;
      for (const [other, s] of clients) inventory(other, s.profile);
      setTimeout(() => { for (const [other, s] of clients) inventory(other, s.profile); }, 30_000);
      send(ws, { type: "notice", text: "Roast corn added to your backpack." });
    } else if (player.zone === "street" && within(player, points.vendor)) send(ws, { type: "notice", text: "Corn seller: Fresh corn! Try the sample by the road." });
  });
});
setInterval(() => {
  const players = [...clients.values()].map(({ player }) => player);
  for (const [ws, { player }] of clients) send(ws, { type: "state", players: players.filter(other => player.zone === other.zone && within(player, other, 22)) });
}, 100);
web.listen(Number(process.env.PORT || 3000), "0.0.0.0", () => console.log("Yaba RP listening"));
