// Keyboard and mouse, normalised into one pilot-intent object the flight model reads.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys, mouseX: 0, mouseY: 0, mouseSeen: false, pressed: new Set(),
    axis(name) { return keys.has(name) ? 1 : 0; },
    consume(code) { const hit = this.pressed.has(code); this.pressed.delete(code); return hit; },
  };
  addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) input.pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
    input.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
    input.mouseSeen = true;
  });
  canvas.addEventListener("pointerdown", () => input.pressed.add("Pointer"));
  return input;
}
