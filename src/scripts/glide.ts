/* Scrolls a box the way a hand does: eased, and on the preview's own clock,
   so pausing the preview pauses the scroll. Returns how long it takes. */
export function glideTo(box: HTMLElement, top: number, ms?: number): number {
  const from = box.scrollTop;
  const to = Math.max(0, Math.min(top, box.scrollHeight - box.clientHeight));
  const far = Math.abs(to - from);
  if (far < 2) return 0;
  const dur = box.closest("[data-cueing]") ? 1 : ms ?? Math.min(1500, 520 + far * 0.9);
  if (dur <= 1) {
    box.scrollTop = to;
    return 0;
  }
  const clock = box.animate([], { duration: dur });
  clock.id = "glide";
  box.getAnimations().forEach((a) => a.id === "glide" && a !== clock && a.cancel());
  const step = () => {
    const p = clock.effect?.getComputedTiming().progress;
    if (clock.playState === "idle") return;
    if (p == null || clock.playState === "finished") return void (box.scrollTop = to);
    const e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
    box.scrollTop = from + (to - from) * e;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return dur;
}
