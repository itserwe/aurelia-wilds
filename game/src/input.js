// Keyboard + mouse state. Movement is screen-relative so WASD matches
// what the isometric camera shows.
export const keys = new Set();
export const mouse = { x: 640, y: 360, down: false };
const pressed = new Set();

export function initInput(canvas, onFirstKey) {
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
    onFirstKey();
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (1280 / r.width);
    mouse.y = (e.clientY - r.top) * (720 / r.height);
  });
  canvas.addEventListener('mousedown', () => { mouse.down = true; onFirstKey(); });
  addEventListener('mouseup', () => { mouse.down = false; });
}
export function wasPressed(k) {
  if (!pressed.has(k)) return false;
  pressed.delete(k);
  return true;
}
export function moveVector() {
  let sx = 0, sy = 0;
  if (keys.has('a') || keys.has('arrowleft')) sx -= 1;
  if (keys.has('d') || keys.has('arrowright')) sx += 1;
  if (keys.has('w') || keys.has('arrowup')) sy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) sy += 1;
  if (!sx && !sy) return null;
  // Screen axes to tile axes for the 2:1 isometric projection.
  const tx = sx + sy * 2;
  const ty = -sx + sy * 2;
  const len = Math.hypot(tx, ty);
  return { x: tx / len, y: ty / len, screenX: sx };
}
export const sprinting = () => keys.has('shift');
