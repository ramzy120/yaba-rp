import * as T from "three";
import { apartmentScene, person, streetScene } from "./scene.js";
import { points, spawn, walkable, within, type ClientMessage, type ServerMessage, type Zone } from "./shared.js";
import "./style.css";

function el<E extends HTMLElement>(id: string) { return document.getElementById(id) as E; }
const canvas = el<HTMLCanvasElement>("world");
const status = el("online");
const hint = el("hint");
const welcome = el<HTMLDialogElement>("welcome");
let renderer: T.WebGLRenderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true });
} catch {
  status.textContent = "3D unavailable";
  hint.textContent = "This device could not start WebGL. Try an up-to-date browser with hardware acceleration.";
  throw new Error("WebGL renderer unavailable");
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const world = new T.Scene();
world.background = new T.Color(0xb6c8c1);
world.fog = new T.Fog(0xb6c8c1, 22, 55);
const camera = new T.PerspectiveCamera(58, 1, 0.1, 100);
world.add(new T.HemisphereLight(0xffefd0, 0x75827a, 2.3));
const sun = new T.DirectionalLight(0xffdfac, 2.35);
sun.position.set(-6, 12, 7);
world.add(sun);
const street = streetScene();
const apartment = apartmentScene();
const avatar = person(0x496f66);
const peers = new Map<string, { model: T.Group; target: T.Vector3 }>();
world.add(street.group, apartment, avatar);
apartment.visible = false;
avatar.position.set(spawn.x, 0.06, spawn.z);

let zone: Zone = "street";
let id = "";
let socket: WebSocket | undefined;
let nickname = localStorage.getItem("yaba-name") || "";
let yaw = 0;
let tilt = 0.39;
let drag: {x:number;y:number} | undefined;
let noticeUntil = 0;
const keys = new Set<string>();
function showNotice(text: string) { hint.textContent = text; noticeUntil = performance.now() + 3000; }
function send(message: ClientMessage) { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)); }
function setLocation(next: Zone, x: number, z: number) {
  zone = next;
  avatar.position.set(x, 0.06, z);
  street.group.visible = zone === "street";
  apartment.visible = zone === "apartment";
  el("place").textContent = zone === "street" ? "Hussey Road" : "Apartment";
  el("area").textContent = zone === "street" ? "Yabatech block" : "Inside";
}
function connect() {
  status.textContent = "Connecting";
  socket = new WebSocket(`${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/ws`);
  socket.addEventListener("open", () => send({ type: "join", name: nickname, token: localStorage.getItem("yaba-session") || undefined }));
  socket.addEventListener("close", event => {
    id = "";
    status.textContent = event.code === 1008 ? "Session closed" : "Reconnecting";
    if (event.code !== 1008) window.setTimeout(connect, 1700);
  });
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data) as ServerMessage;
    if (message.type === "ready") {
      id = message.id;
      localStorage.setItem("yaba-session", message.token);
      setLocation("street", spawn.x, spawn.z);
      status.textContent = "Online";
    }
    if (message.type === "state") {
      const self = message.players.find(player => player.id === id);
      if (self && (self.zone !== zone || !within(avatar.position, self, 1.4))) setLocation(self.zone, self.x, self.z);
      const nearby = new Set<string>();
      for (const player of message.players) {
        if (player.id === id || player.zone !== zone) continue;
        nearby.add(player.id);
        let peer = peers.get(player.id);
        if (!peer) {
          const model = person(0xbc694b);
          model.position.set(player.x, 0.06, player.z);
          peer = { model, target: model.position.clone() };
          peers.set(player.id, peer);
          world.add(model);
        }
        peer.target.set(player.x, 0.06, player.z);
      }
      for (const [peerId, peer] of peers) if (!nearby.has(peerId)) { world.remove(peer.model); peers.delete(peerId); }
      status.textContent = `${nearby.size + 1} nearby`;
    }
    if (message.type === "inventory") {
      el("items").textContent = message.food ? `Roast corn × ${message.food}` : "Empty";
      street.pickup.visible = !message.pickedUp;
    }
    if (message.type === "notice") showNotice(message.text);
    if (message.type === "chat") {
      const messages = el("messages");
      const line = document.createElement("div");
      line.textContent = `${message.name}: ${message.text}`;
      messages.append(line);
      while (messages.childElementCount > 6) messages.firstElementChild?.remove();
      messages.scrollTop = messages.scrollHeight;
    }
  });
}
function toggleBag() { el("bag").hidden = !el("bag").hidden; }
el("action").onclick = () => send({ type: "interact" });
el("bag-button").onclick = toggleBag;
el<HTMLFormElement>("join").onsubmit = event => {
  event.preventDefault();
  nickname = el<HTMLInputElement>("name").value.trim();
  if (!nickname) return;
  localStorage.setItem("yaba-name", nickname);
  welcome.close();
  connect();
};
el<HTMLFormElement>("chat").onsubmit = event => {
  event.preventDefault();
  const input = el<HTMLInputElement>("message");
  if (!id || !input.value.trim()) return;
  send({ type: "chat", text: input.value });
  input.value = "";
  input.blur();
};
if (nickname) connect(); else welcome.showModal();
window.addEventListener("keydown", event => {
  if (event.target instanceof HTMLInputElement || welcome.open) return;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) event.preventDefault();
  keys.add(event.key.toLowerCase());
  if (event.repeat) return;
  if (event.key.toLowerCase() === "e") send({ type: "interact" });
  if (event.key.toLowerCase() === "b") toggleBag();
});
window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-key]")) {
  const key = button.dataset.key!.toLowerCase();
  button.onpointerdown = event => { button.setPointerCapture(event.pointerId); keys.add(key); };
  button.onlostpointercapture = () => keys.delete(key);
}
canvas.onpointerdown = event => {
  if (drag) return;
  canvas.setPointerCapture(event.pointerId);
  drag = { x: event.clientX, y: event.clientY };
};
canvas.onpointermove = event => {
  if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
  yaw -= (event.clientX - drag.x) * 0.008;
  tilt = T.MathUtils.clamp(tilt + (event.clientY - drag.y) * 0.005, 0.15, 0.9);
  drag = { x: event.clientX, y: event.clientY };
};
canvas.onlostpointercapture = () => { drag = undefined; };

const cameraTarget = new T.Vector3();
let previousFrame = performance.now();
let lastSent = 0;
function render(now: number) {
  const dt = Math.min((now - previousFrame) / 1000, 0.05);
  previousFrame = now;
  const forward = Number(keys.has("w") || keys.has("arrowup")) - Number(keys.has("s") || keys.has("arrowdown"));
  const side = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
  if (id && (forward || side)) {
    const step = 4.4 * dt / Math.hypot(forward, side);
    const dx = (side * Math.cos(yaw) - forward * Math.sin(yaw)) * step;
    const dz = (-side * Math.sin(yaw) - forward * Math.cos(yaw)) * step;
    const p = avatar.position;
    if (walkable(zone, p.x + dx, p.z)) p.x += dx;
    if (walkable(zone, p.x, p.z + dz)) p.z += dz;
    avatar.rotation.y = Math.atan2(dx, dz);
  }
  if (id && now - lastSent >= 65) {
    send({ type: "move", x: avatar.position.x, z: avatar.position.z });
    lastSent = now;
  }
  const p = avatar.position;
  if (now > noticeUntil) {
    let prompt = "Drag to look around. Walk up to a door, vendor or item.";
    if (zone === "apartment") prompt = within(p, points.exit) ? "Interact to go back outside." : "Walk toward the entrance to exit.";
    else if (within(p, points.door)) prompt = "Interact to enter the apartment.";
    else if (within(p, points.food) && street.pickup.visible) prompt = "Interact to pick up roast corn.";
    else if (within(p, points.vendor)) prompt = "Interact to talk to the corn seller.";
    if (hint.textContent !== prompt) hint.textContent = prompt;
  }
  for (const peer of peers.values()) peer.model.position.lerp(peer.target, Math.min(1, dt * 12));
  const distance = zone === "street" ? 6.4 : 3.6;
  const horizontal = Math.cos(tilt) * distance;
  cameraTarget.set(p.x + Math.sin(yaw) * horizontal, p.y + 1.1 + Math.sin(tilt) * distance, p.z + Math.cos(yaw) * horizontal);
  camera.position.copy(cameraTarget);
  camera.lookAt(p.x, p.y + 1.15, p.z);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (Math.abs(canvas.width / renderer.getPixelRatio() - width) >= 1 || Math.abs(canvas.height / renderer.getPixelRatio() - height) >= 1) {
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }
  renderer.render(world, camera);
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
