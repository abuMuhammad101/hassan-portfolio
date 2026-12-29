/* The picture stories (Clicker, isTyme): chapters of screens, played by the
   shared player. Markup, all inside `root`:
     [data-panel]   optional parts; their chapters play one part after another
     [data-ch]      one per chapter in a part; a button in it jumps there
     [data-shot]    anything shown only on its chapter. It gets `on`; the one
                    just left keeps `was` until the next change
     [data-hot]     the spot a person would tap next; tapping it moves on
     [data-go]      previous / next, by hand
     [data-ghost]   the cursor that taps the spot before a chapter ends
   `.tick` on root restarts per-chapter CSS animations; --dur is the length. */
import { createPlayer, later, readingTime } from "./player";

interface Options {
  /** The least a chapter needs for its own motion, in ms. */
  least?: number;
  watch?: HTMLElement;
  tapToPause?: HTMLElement;
  /** A different part comes on. */
  onPart?: (part: number) => void;
}

export function initStory(root: HTMLElement, opts: Options = {}) {
  const found = [...root.querySelectorAll<HTMLElement>("[data-panel]")];
  const parts = found.length ? found : [root];
  const at = parts.flatMap((p, k) => [...p.querySelectorAll("[data-ch]")].map((_, i) => ({ part: k, i })));
  const caps = [...root.querySelectorAll<HTMLElement>("[data-pl-cap]")].map((c) => c.textContent ?? "");
  const time = (i: number) => readingTime(caps[i], opts.least ?? 5200);

  const ghost = root.querySelector<HTMLElement>("[data-ghost]");
  let part = 0;
  let cancel: (() => void)[] = [];
  const clear = () => {
    cancel.forEach((c) => c());
    cancel = [];
    ghost?.classList.remove("on");
  };
  const soon = (ms: number, fn: () => void) => cancel.push(later(root, ms, fn));

  // Before a chapter ends, the cursor glides to what a person would tap next.
  const glide = () => {
    const el = [...parts[part].querySelectorAll<HTMLElement>("[data-hot].on")].find((e) => e.getClientRects().length);
    const host = ghost?.offsetParent as HTMLElement | null;
    if (!ghost || !el || !host) return;
    const r = el.getBoundingClientRect();
    const h = host.getBoundingClientRect();
    ghost.style.transform = `translate(${r.left - h.left + r.width / 2}px, ${r.top - h.top + r.height / 2}px)`;
    ghost.classList.add("on");
    soon(1050, () => {
      ghost.classList.remove("click");
      void ghost.offsetWidth;
      ghost.classList.add("click");
    });
  };

  const show = (n: number) => {
    const { part: p, i } = at[n];
    if (p !== part) {
      part = p;
      opts.onPart?.(p);
    }
    parts[p].querySelectorAll<HTMLElement>("[data-ch]").forEach((li, k) => {
      li.classList.toggle("on", k === i);
      const b = li.querySelector("button");
      if (k === i) b?.setAttribute("aria-current", "step");
      else b?.removeAttribute("aria-current");
    });
    parts[p].querySelectorAll<HTMLElement>("[data-shot]").forEach((s) => {
      const on = Number(s.dataset.shot) === i;
      s.classList.toggle("was", s.classList.contains("on") && !on);
      s.classList.toggle("on", on);
    });
  };

  const player = createPlayer(root, {
    time,
    watch: opts.watch,
    tapToPause: opts.tapToPause,
    enter: (n) => {
      clear();
      show(n);
      if (ghost && n < at.length - 1) soon(time(n) - 1500, glide);
    },
    leave: clear,
  });

  const first = (p: number) => at.findIndex((a) => a.part === p);
  root.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const ch = t.closest<HTMLElement>("[data-ch] button");
    if (ch) return player.goto([...root.querySelectorAll("[data-ch]")].indexOf(ch.closest("[data-ch]")!));
    const go = t.closest<HTMLElement>("[data-go]");
    if (go || t.closest("[data-hot]")) {
      const n = player.index + Number(go?.dataset.go ?? 1);
      if (n >= 0 && n < at.length) player.goto(n);
    }
  });
  return { player, first };
}
