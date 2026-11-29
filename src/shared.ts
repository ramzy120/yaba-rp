export type Zone = "street" | "apartment";
export type Player = { id: string; name: string; x: number; z: number; zone: Zone };
export type ClientMessage = { type: "join"; name: string; token?: string } | { type: "move"; x: number; z: number } | { type: "interact" } | { type: "chat"; text: string };
export type ServerMessage = { type: "ready"; id: string; token: string } | { type: "state"; players: Player[] } | { type: "inventory"; food: number; pickedUp: boolean } | { type: "chat"; name: string; text: string } | { type: "notice"; text: string };
export const points = { door: { x: 5, z: -1 }, vendor: { x: -5, z: -2 }, food: { x: -3, z: 1 }, exit: { x: 0, z: 4.4 } };
export const spawn = { x: 0, z: 6 };
export const within = (a: {x:number;z:number}, b: {x:number;z:number}, distance = 1.75) => Math.hypot(a.x - b.x, a.z - b.z) <= distance;
export function walkable(zone: Zone, x: number, z: number): boolean {
  if (zone === "apartment") return Math.abs(x) <= 5.5 && z >= -4.5 && z <= 5;
  return Math.abs(x) <= 7 && Math.abs(z) <= 15 && !(x > 4 && z < -2);
}
