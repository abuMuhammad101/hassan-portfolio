/* One player for every preview on the site.

   Pause is a real pause. The clock, the cursor, the typing, the transitions
   and the video all stop on the same frame, and play carries on from it.
   That works because everything timed inside a preview is a Web Animation:
   CSS animations and transitions already are, and `later()` below replaces
   setTimeout with one. Holding the preview is then one sweep over
   `root.getAnimations()`.

   A story plays once and rests on its last frame. Picking a chapter plays
   that chapter and waits. Scrolling away holds it, coming back carries on. */

export type State = "idle" | "playing" | "paused" | "waiting" | "yours" | "ended";

/** A timeout that pauses with the preview. While a story is being cued
    (replayed silently to a chapter) it runs far faster. */
export function later(el: Element, ms: number, fn: () => void): () => void {
  const fast = el.closest("[data-cueing]") ? 14 : 1;
  const a = el.animate([], { duration: Math.max(1, ms / fast) });
  a.id = "later";
  a.onfinish = fn;
  return () => {
    a.onfinish = null;
    a.cancel();
  };
}

export interface PlayerOptions {
  /** How long chapter i stays, in ms. */
  time: (i: number) => number;
  /** Set the preview to chapter i. `jump` is true when it doesn't follow from the one before. */
  enter: (i: number, jump: boolean) => void | Promise<void>;
  /** The visitor took over, or the story stopped: tidy up the cursor. */
  leave?: () => void;
  onHold?: () => void;
  onRelease?: () => void;
  /** What has to be on screen for the story to start. Defaults to root. */
  watch?: HTMLElement;
  /** A click on this surface plays and pauses, like a video. */
  tapToPause?: HTMLElement;
}

export interface Player {
  readonly state: State;
  readonly index: number;
  goto(i: number): void;
  yours(): void;
}

const WORD: Record<State, string> = {
  idle: "Play",
  playing: "Pause",
  paused: "Resume",
  waiting: "Continue",
  yours: "Resume tour",
  ended: "Watch again",
};

export function createPlayer(root: HTMLElement, o: PlayerOptions): Player {
  const dock = root.querySelector<HTMLElement>("[data-player]")!;
  const go = dock.querySelector<HTMLButtonElement>("[data-pl-go]")!;
  const word = dock.querySelector<HTMLElement>("[data-pl-word]")!;
  const count = dock.querySelector<HTMLElement>("[data-pl-n]")!;
  const caps = [...dock.querySelectorAll<HTMLElement>("[data-pl-cap]")];
  const live = dock.querySelector<HTMLElement>("[data-pl-caps]")!;
  const now = dock.querySelector<HTMLElement>("[data-pl-now]")!;
  const segs = [...dock.querySelectorAll<HTMLButtonElement>("[data-pl-seg]")];
  const fills = segs.map((s) => s.querySelector<HTMLElement>("b")!);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let state: State = "idle";
  let idx = 0;
  let solo = false; // a chapter picked by hand: play it, then wait
  let clock: Animation | undefined;
  let held: Animation[] | null = null;
  let away = false;
  let run = 0;

  const say = () => {
    word.textContent = WORD[state];
    // The word sets the pill's width, so the pill can ease to it.
    go.style.setProperty("--word", `${word.scrollWidth}px`);
    go.setAttribute("aria-label", `${WORD[state]}: ${segs[idx]?.title ?? ""}`);
    live.setAttribute("aria-live", state === "playing" ? "off" : "polite");
    root.dataset.state = state;
    root.dataset.playing = String(state === "playing");
  };

  const mark = () => {
    segs.forEach((s, k) => {
      s.classList.toggle("on", k === idx);
      if (k === idx) s.setAttribute("aria-current", "step");
      else s.removeAttribute("aria-current");
      s.classList.toggle("done", k < idx || (k === idx && (state === "ended" || state === "waiting")));
    });
    caps.forEach((c, k) => {
      c.classList.toggle("on", k === idx);
      c.setAttribute("aria-hidden", String(k !== idx));
    });
    count.textContent = String(idx + 1);
    now.textContent = caps[idx]?.querySelector("b")?.textContent ?? "";
  };

  const hold = () => {
    const fresh = !held;
    const running = root.getAnimations({ subtree: true }).filter((a) => {
      const t = (a.effect as KeyframeEffect | null)?.target;
      return a.playState === "running" && t && (a === clock || !dock.contains(t));
    });
    running.forEach((a) => a.pause());
    held = [...(held ?? []), ...running];
    if (fresh) o.onHold?.();
  };
  const release = () => {
    if (!held) return;
    held.forEach((a) => a.playState === "paused" && a.play());
    held = null;
    o.onRelease?.();
  };

  const set = (s: State) => {
    state = s;
    say();
    mark();
  };

  const stopClock = () => {
    if (clock) clock.onfinish = null;
    clock?.cancel();
    clock = undefined;
  };

  const start = async (i: number, jump: boolean) => {
    const my = ++run;
    release();
    stopClock();
    idx = i;
    set("playing");
    const ms = o.time(i);
    root.style.setProperty("--dur", `${ms}ms`);
    root.classList.remove("tick");
    void root.offsetWidth;
    root.classList.add("tick");
    const ready = o.enter(i, jump);
    if (ready) await ready;
    if (my !== run) return;
    clock = fills[i].animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: ms, fill: "forwards" });
    clock.onfinish = () => {
      const last = i === segs.length - 1;
      if (!last && !solo) return void start(i + 1, false);
      set(last ? "ended" : "waiting");
      stopClock();
      o.leave?.();
    };
    if (away || held) hold();
  };

  const pause = () => {
    hold();
    set("paused");
  };

  const toggle = () => {
    if (state === "playing") return pause();
    if (state === "paused") {
      release();
      return set("playing");
    }
    solo = false;
    if (state === "ended") return void start(0, true);
    if (state === "waiting") return void start(idx + 1, true);
    void start(idx, true); // idle, or handing back from the visitor
  };

  const goto = (i: number) => {
    solo = true;
    void start(Math.max(0, Math.min(segs.length - 1, i)), true);
  };

  const yours = () => {
    if (state === "yours") return;
    run++;
    solo = false;
    release();
    stopClock();
    set("yours");
    o.leave?.();
  };

  go.addEventListener("click", toggle);
  segs.forEach((s, i) => s.addEventListener("click", () => goto(i)));
  dock.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = Math.max(0, Math.min(segs.length - 1, idx + d));
    if (n === idx) return;
    goto(n);
    if (document.activeElement !== go) segs[n].focus();
  });

  const surface = o.tapToPause;
  if (surface) {
    surface.classList.add("pl-surface");
    let x0 = 0;
    let y0 = 0;
    let swiped = false;
    surface.addEventListener("touchstart", (e) => {
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
      swiped = false;
    }, { passive: true });
    surface.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - x0;
      const dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      swiped = true;
      const n = idx + (dx < 0 ? 1 : -1);
      if (n >= 0 && n < segs.length) goto(n);
    });
    // The answer shows where the visitor is looking, then gets out of the way.
    const mark = document.createElement("span");
    mark.className = "pl-flash";
    mark.setAttribute("aria-hidden", "true");
    mark.innerHTML = "<i></i>";
    surface.append(mark);
    surface.addEventListener("click", (e) => {
      if (swiped) return void (swiped = false);
      if ((e.target as HTMLElement).closest("button, a, input")) return;
      const playing = state === "playing";
      toggle();
      mark.dataset.show = playing ? "pause" : "play";
      mark.classList.remove("go");
      void mark.offsetWidth;
      mark.classList.add("go");
    });
  }

  // On screen means half the preview, or half the screen when it is taller.
  const seen = (on: boolean) => {
    if (on) {
      if (away && held && state === "playing") release();
      away = false;
      if (state === "idle" && !reduce) void start(0, false);
    } else {
      away = true;
      if (state === "playing") hold();
    }
  };
  let inView = false;
  new IntersectionObserver(
    ([e]) => {
      inView = e.intersectionRect.height >= Math.min(e.boundingClientRect.height, innerHeight) * (inView ? 0.3 : 0.5);
      seen(inView && !document.hidden);
    },
    { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1] },
  ).observe(o.watch ?? root);
  // The bar floats (sticky, in player.css) until its own place scrolls into view.
  new IntersectionObserver(
    ([e]) => dock.classList.toggle("float", !e.isIntersecting && e.boundingClientRect.top > 0),
    { rootMargin: "0px 0px -15px 0px" },
  ).observe(root.querySelector("[data-pl-end]")!);
  document.addEventListener("visibilitychange", () => seen(inView && !document.hidden));

  say();
  mark();
  document.fonts?.ready.then(say);

  return {
    get state() {
      return state;
    },
    get index() {
      return idx;
    },
    goto,
    yours,
  };
}

/** Long enough to read the caption, never shorter than the motion needs. */
export const readingTime = (text: string, least = 0) => Math.max(least, text.trim().split(/\s+/).length * 230 + 1100);
