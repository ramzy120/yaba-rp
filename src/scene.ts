import * as T from "three";

const materials = new Map<number, T.MeshStandardMaterial>();
const cube = new T.BoxGeometry();
function material(color: number) {
  let entry = materials.get(color);
  if (!entry) {
    entry = new T.MeshStandardMaterial({ color, roughness: 0.83 });
    materials.set(color, entry);
  }
  return entry;
}
export function box(parent: T.Object3D, color: number, x: number, y: number, z: number, width: number, height: number, depth: number) {
  const mesh = new T.Mesh(cube, material(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  parent.add(mesh);
  return mesh;
}
export function person(color: number) {
  const model = new T.Group();
  box(model, color, 0, 0.79, 0, 0.48, 0.58, 0.26);
  box(model, 0x73442f, 0, 1.2, 0, 0.3, 0.31, 0.28);
  box(model, 0x2d2420, 0, 1.38, 0, 0.32, 0.1, 0.3);
  for (const side of [-1, 1]) {
    box(model, 0x2b3b45, side * 0.12, 0.26, 0, 0.19, 0.52, 0.2);
    box(model, 0x73442f, side * 0.31, 0.78, 0, 0.13, 0.48, 0.16);
  }
  return model;
}
function sign(parent: T.Group, label: string, x: number, y: number, z: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#183331";
  context.fillRect(0, 0, 512, 128);
  context.fillStyle = "#f4db9e";
  context.font = "bold 44px sans-serif";
  context.textAlign = "center";
  context.fillText(label, 256, 79);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const plane = new T.Mesh(new T.PlaneGeometry(2.7, 0.68), new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide }));
  plane.position.set(x, y, z);
  parent.add(plane);
}
export function streetScene() {
  const group = new T.Group();
  box(group, 0xab9470, 0, -0.24, 0, 36, 0.4, 46);
  box(group, 0x454a4b, 0, -0.1, 0, 6.3, 0.19, 34);
  for (let z = -15; z <= 15; z += 3) box(group, 0xe3c788, 0, 0.001, z, 0.09, 0.01, 1.2);
  for (const side of [-1, 1]) {
    box(group, 0xbdad8b, side * 3.6, 0, 0, 0.9, 0.16, 32);
    for (const z of [-12, -6, 5, 11]) {
      if (side === 1 && z === -6) continue;
      box(group, side === 1 ? 0xc58663 : 0xe2bb8a, side * 9.3, 1.6, z, 3.7, 3.2, 4.6);
      box(group, 0x765a4b, side * 9.3, 3.24, z, 3.9, 0.18, 4.8);
      box(group, 0x596d6d, side * 7.43, 2.15, z, 0.08, 0.85, 1.8);
    }
  }
  box(group, 0xdfc1a1, 5, 1.65, -4, 4.4, 3.3, 4);
  box(group, 0x6c4b3c, 5, 0.99, -1.97, 0.92, 1.98, 0.08);
  sign(group, "APARTMENTS", 5, 2.44, -1.95);
  box(group, 0x805332, -5, 0.49, -2.55, 2.3, 0.97, 0.75);
  box(group, 0xcd6d39, -5, 2.1, -2.6, 2.55, 0.16, 1.3);
  for (const x of [-6, -4]) box(group, 0x664d37, x, 1.31, -2.93, 0.1, 1.55, 0.1);
  sign(group, "ROAST CORN", -5, 2.5, -2.52);
  const vendor = person(0xd26d42);
  vendor.position.set(-5, 0.1, -3.35);
  group.add(vendor);
  for (let x = -5.8; x < -4.1; x += 0.32) box(group, 0xf5cb58, x, 1.02, -2.55, 0.16, 0.1, 0.46);
  box(group, 0x344540, 0, 2.8, -13, 6.2, 0.16, 0.18);
  for (const x of [-3, 3]) box(group, 0x344540, x, 1.4, -13, 0.15, 2.8, 0.15);
  sign(group, "YABA  •  HUSSEY RD", 0, 2.95, -12.87);
  const pickup = box(group, 0xf3c452, -3, 0.27, 1, 0.33, 0.32, 0.33);
  return { group, pickup };
}
export function apartmentScene() {
  const group = new T.Group();
  box(group, 0xb69471, 0, -0.11, 0, 12, 0.2, 11);
  box(group, 0xded2b4, 0, 1.6, -5, 12, 3.2, 0.3);
  for (const x of [-6, 6]) box(group, 0xded2b4, x, 1.6, 0, 0.3, 3.2, 10);
  box(group, 0x4f7775, -3, 0.33, -2, 2.6, 0.65, 1.05);
  box(group, 0x4f7775, -3, 0.91, -2.47, 2.6, 0.6, 0.24);
  box(group, 0x735940, 4.2, 0.46, -3.8, 2.35, 0.92, 0.8);
  box(group, 0xb06e4e, 0, 0.01, 4.35, 1.5, 0.03, 0.8);
  sign(group, "STREET EXIT", 0, 1.3, 4.98);
  return group;
}
