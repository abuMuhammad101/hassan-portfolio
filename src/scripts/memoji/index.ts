/* What the memoji on the message button does, and when.

   - It watches the pointer, and waves when the visitor reaches for the button.
   - It speaks up by itself once per visit at most: only after real interest, only
     in a pause, and never again for a month once it has been waved away.
   - When the window opens it moves up into the header and looks at what is being
     written, so the visitor's eye goes to the same place.
   - It reacts to "chat:state" events (sending, sent, error) from the form.
   - A still picture stands in until the 3D code arrives, and for good when the
     visitor prefers reduced motion or is saving data. */
import type { Memoji } from "./scene";

const root = document.querySelector<HTMLElement>("[data-chat]");
if (root) setUp(root);

function setUp(chat: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => chat.querySelector<T>(s)!;
  const me = $("[data-me]"),
    canvas = $<HTMLCanvasElement>("[data-me] canvas"),
    fab = $("[data-chat-open]"),
    launch = $("[data-launch]"),
    seat = $("[data-seat]"),
    hello = $("[data-hello]"),
    input = $<HTMLTextAreaElement>("[data-input]");
  const calm = matchMedia("(prefers-reduced-motion: reduce)"),
    mouse = matchMedia("(hover: hover) and (pointer: fine)"),
    saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
  const isOpen = () => chat.dataset.state === "open",
    atDesk = () => document.documentElement.classList.contains("at-desk");

  // ---- the 3D head, loaded once and only when it will be used
  let memoji: Memoji | undefined, loading: Promise<Memoji | undefined> | undefined;
  function load() {
    if (calm.matches || saving) return Promise.resolve(undefined);
    loading ??= import("./scene")
      .then((m) => m.createMemoji(canvas, "/memoji/memoji.glb"))
      .then((m) => {
        memoji = m;
        me.classList.add("live");
        rest();
        return m;
      })
      .catch(() => undefined); // the still picture stays
    return loading;
  }
  const whenIdle = (go: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 1500));
  const soon = () => mouse.matches && whenIdle(load);
  if (atDesk()) addEventListener("desk:leave", () => setTimeout(soon, 1200), { once: true });
  else if (document.readyState === "complete") soon();
  else addEventListener("load", soon, { once: true });

  const rest = () => memoji?.sleep(document.hidden || atDesk());
  document.addEventListener("visibilitychange", rest);
  addEventListener("desk:leave", rest);

  // ---- where it looks
  const lookAt = (x: number, y: number) => {
    const r = me.getBoundingClientRect(),
      dx = x - (r.left + r.width / 2),
      dy = y - (r.top + r.height * 0.3);
    memoji?.look(Math.tanh(dx / 420), Math.tanh(dy / 420));
  };
  let writing = 0;
  document.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "mouse" && !writing) lookAt(e.clientX, e.clientY);
    },
    { passive: true },
  );
  document.documentElement.addEventListener("pointerleave", () => !writing && memoji?.look(0, 0));
  function readAlong() {
    // Follow the end of the line being written, then look up once the writing stops.
    const r = input.getBoundingClientRect(),
      along = Math.min(1, (input.value.length % 44) / 44);
    lookAt(r.left + r.width * along, r.top + r.height / 2);
    clearTimeout(writing);
    writing = window.setTimeout(() => {
      writing = 0;
      memoji?.look(0, 0);
    }, 1600);
  }
  input.addEventListener("input", readAlong);
  input.addEventListener("focus", readAlong);

  // ---- the greeting beside the button
  let hideTimer = 0;
  const say = (ms = 0) => {
    if (isOpen()) return;
    hello.dataset.on = "";
    clearTimeout(hideTimer);
    if (ms) hideTimer = window.setTimeout(hush, ms);
  };
  const hush = () => {
    clearTimeout(hideTimer);
    if (hello.matches(":focus-within")) return;
    delete hello.dataset.on;
  };
  const wave = () => load().then((m) => m?.wave());
  launch.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse" || isOpen()) return;
    wave();
    say();
  });
  launch.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse" && hello.dataset.on !== undefined) say(900);
  });
  fab.addEventListener("focus", () => fab.matches(":focus-visible") && !isOpen() && wave());

  // ---- speaking up once, when it is likely to be welcome
  const QUIET = "memoji-quiet",
    MONTH = 30 * 864e5;
  const store = (s: () => Storage) => ({
    get: (k: string) => {
      try {
        return s().getItem(k);
      } catch {
        return null;
      }
    },
    set: (k: string, v: string) => {
      try {
        s().setItem(k, v);
      } catch {}
    },
  });
  const visit = store(() => sessionStorage),
    always = store(() => localStorage);
  const quiet = () => {
    visit.set(QUIET, "1");
    clearInterval(watch);
  };
  $("[data-hello-close]").addEventListener("click", () => {
    always.set(QUIET, String(Date.now()));
    quiet();
    delete hello.dataset.on;
    fab.focus({ preventScroll: true });
  });

  let seconds = 0,
    lastMove = 0;
  addEventListener("scroll", () => (lastMove = performance.now()), { passive: true });
  const watch = window.setInterval(() => {
    if (document.hidden || atDesk()) return;
    seconds++;
    const read = (scrollY + innerHeight) / document.documentElement.scrollHeight,
      nearEnd = scrollY > 200 && read > 0.6 && seconds >= 12,
      reading = mouse.matches && read > 0.35 && scrollY > 200 && seconds >= 30;
    if (!nearEnd && !reading) return;
    // Wait for a pause, and never talk over something the visitor is doing.
    const busy = document.activeElement?.matches("input, textarea, select") || !!getSelection()?.toString() || !!document.querySelector("dialog[open]");
    // One ask at a time: stay quiet while a contact card or button is already in view.
    const asked = [...document.querySelectorAll("main [data-open-chat], .cta-card, .cta-strip")].some((el) => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && r.bottom > 0 && r.top < innerHeight;
    });
    if (busy || asked || isOpen() || performance.now() - lastMove < 900) return;
    quiet();
    wave().then(() => say(8000));
  }, 1000);
  if (visit.get(QUIET) || Date.now() - Number(always.get(QUIET) ?? 0) < MONTH) clearInterval(watch);

  // ---- which door the visitor came through, sent along with the message
  document.addEventListener(
    "click",
    (e) => {
      const from = (e.target as Element).closest<HTMLElement>("[data-open-chat], [data-chat-open]");
      if (from && !isOpen()) chat.dataset.via = from.dataset.cta ?? (from === fab ? "message button" : "link on the page");
    },
    true,
  );

  // ---- moving between the button and the window's header
  new MutationObserver(() => {
    const to = isOpen() ? seat : fab;
    if (me.parentElement === to) return;
    const a = me.getBoundingClientRect();
    to.prepend(me);
    if (isOpen()) {
      quiet();
      delete hello.dataset.on;
      load();
      readAlong();
    } else memoji?.look(0, 0);
    if (calm.matches) return;
    const b = me.getBoundingClientRect();
    me.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "none" }], {
      duration: 460,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
  }).observe(chat, { attributes: true, attributeFilter: ["data-state"] });

  // ---- how the message is getting on
  document.addEventListener("chat:state", (e) => {
    const state = (e as CustomEvent<{ state: string }>).detail?.state;
    clearTimeout(writing);
    writing = 0;
    memoji?.tilt(state === "error" ? 0.16 : 0);
    memoji?.smile(state === "sent" ? 1 : 0);
    if (state === "sending") memoji?.look(0, -0.8);
    else memoji?.look(0, 0);
    if (state === "sent") {
      always.set(QUIET, String(Date.now()));
      memoji?.wave();
      setTimeout(() => memoji?.smile(0), 4000);
    }
  });
}
