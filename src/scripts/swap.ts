/* Words that change in place. Each letter rolls up and out while the next
   phrase rolls in behind it, and the space they sit in glides to fit.

   Markup: [data-swap] holds a JSON list of phrases in data-swap and shows the
   first one as plain text, so nothing depends on this script. It is hidden
   from screen readers; the link around it carries one steady label. */
const still = matchMedia("(prefers-reduced-motion: reduce)");

function swapWords(el: HTMLElement, onChange?: (i: number) => void) {
  const words: string[] = JSON.parse(el.dataset.swap!);
  if (words.length < 2 || still.matches) return;
  const host = el.closest<HTMLElement>("a, button") ?? el;
  const build = (text: string) => {
    const w = document.createElement("span");
    w.className = "sw-w";
    [...text].forEach((ch, i) => {
      const s = document.createElement("span");
      s.textContent = ch;
      s.style.setProperty("--n", String(i));
      w.append(s);
    });
    return w;
  };
  let at = 0,
    now = build(words[0]),
    timer = 0,
    seen = false,
    held = false;
  el.replaceChildren(now);
  el.classList.add("sw-on");

  const next = () => {
    at = (at + 1) % words.length;
    const old = now;
    el.style.width = `${el.getBoundingClientRect().width}px`;
    now = build(words[at]);
    now.classList.add("sw-in");
    old.classList.add("sw-out");
    el.append(now);
    const width = now.getBoundingClientRect().width;
    void el.offsetWidth; // start from here
    now.classList.remove("sw-in");
    old.classList.add("sw-gone");
    el.style.width = `${width}px`;
    onChange?.(at);
    // Back to its natural width afterwards, so a resize never clips it.
    setTimeout(() => {
      old.remove();
      el.style.width = "";
    }, 1100);
  };
  const run = () => {
    clearInterval(timer);
    if (seen && !held && !document.hidden) timer = window.setInterval(next, Number(el.dataset.every ?? 3000));
  };
  // Holds still while someone is about to press it, and when nobody can see it.
  const hold = (v: boolean) => () => {
    held = v;
    run();
  };
  host.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && hold(true)());
  host.addEventListener("pointerleave", hold(false));
  host.addEventListener("focus", hold(true));
  host.addEventListener("blur", hold(false));
  document.addEventListener("visibilitychange", run);
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    run();
  }).observe(el);
}

// A link can carry several openings for the message box, one per phrase.
document.querySelectorAll<HTMLElement>("[data-prefills]").forEach((a) => {
  const lines: string[] = JSON.parse(a.dataset.prefills!);
  a.querySelectorAll<HTMLElement>("[data-swap]").forEach((el) => swapWords(el, (i) => (a.dataset.chatPrefill = lines[i])));
});
