/* The story each interactive prototype tells when it plays on its own.
   Each chapter is a tab in the story window. Its steps are the clicks that
   produce the state its caption describes; selectors point into the
   widget's own markup. */
import type { Chapter } from "../components/StoryDirector.astro";

export interface Story {
  chapters: Chapter[];
  reset?: string;
  accent?: string;
  address?: string;
  pad?: boolean;
}

export const stories: Record<string, Story> = {
  "before-after": {
    accent: "#a87810",
    address: "pilgrimdrivers.example",
    reset: "[data-reset-ba]",
    chapters: [
      {
        tab: "Arrive",
        icon: "airplane-landing",
        title: "It opens on the journey",
        note: "One photograph, one line, one booking card. The page starts with where a family is going, not with a list of cars.",
        steps: [{ point: ".bk" }],
      },
      {
        tab: "Book",
        icon: "map-trifold",
        title: "Three kinds of ride, one card",
        note: "Airport, between the cities, or ziyarat. Each sets the route and shows a fixed fare before anything else is asked.",
        steps: [{ click: '[data-route-btn="cities"]', settle: 1000 }, { click: '[data-route-btn="ziyarat"]' }],
      },
      {
        tab: "Routes",
        icon: "path",
        title: "Pick a route like a place",
        note: "The same three rides are shown as places, not forms. Tap one and the booking card above fills itself in.",
        steps: [{ click: '[data-route-card="airport"]', settle: 900 }],
      },
      {
        tab: "Vehicles",
        icon: "van",
        title: "Chosen by people and bags",
        note: "Families choose by how many travel and how much they carry, not by car model.",
        steps: [{ point: ".car.pick" }],
      },
      {
        tab: "Updates",
        icon: "chat-circle-text",
        title: "Told where they already are",
        note: "The driver, the car and the plate arrive on WhatsApp the night before. No app to install.",
        steps: [{ click: '[data-open="1"]', settle: 700 }, { click: '[data-open="2"]' }],
      },
    ],
  },

  "record-chain": {
    accent: "#4b4fd6",
    reset: "[data-reset]",
    chapters: [
      {
        tab: "Record chain",
        icon: "link",
        title: "Every record ties back",
        note: "Evaluation, plan of care, daily notes, progress: one chain. Each record exists because the one before it does.",
        steps: [{ point: '[data-act="1"]' }],
      },
      {
        tab: "Daily note",
        icon: "lock-simple",
        title: "She tries to start a note",
        note: "The plan isn't certified yet, so the daily note is locked, and the screen says why instead of failing at audit later.",
        steps: [{ click: '[data-act="1"]', settle: 1000 }, { point: '[data-act="2"]' }],
      },
      {
        tab: "Certify",
        icon: "seal-check",
        title: "The fix is one click away",
        note: "Request certification right from the record. Who signs, and what happens next, is already filled in.",
        steps: [{ click: '[data-act="2"]', settle: 600 }, { point: '[data-act="3"]' }],
      },
      {
        tab: "Approved",
        icon: "hourglass-medium",
        title: "The physician signs, the lock opens",
        note: "The status updates itself. The moment the plan is certified, daily notes open, with nothing to chase.",
        steps: [{ click: '[data-act="3"]', settle: 1700 }],
      },
      {
        tab: "Visit 1",
        icon: "note-pencil",
        title: "Now the note opens",
        note: "Visit 1 of 12 starts, already linked to the certified plan. Four sections, nothing to remember.",
        steps: [{ click: '[data-act="4"]', settle: 600 }, { point: "[data-fill]" }],
      },
      {
        tab: "Sign",
        icon: "signature",
        title: "Signing has a rule too",
        note: "The note can be signed only when all four sections are written, so nothing goes out half done.",
        steps: [{ click: "[data-fill]", settle: 1500 }, { click: "[data-sign]", settle: 1300 }],
      },
    ],
  },

  copilot: {
    accent: "#2b8bea",
    reset: "[data-reset-cp]",
    chapters: [
      {
        tab: "Say it",
        icon: "microphone",
        title: "Say it once",
        note: "The clinician taps the mic and asks for a breathing test. The copilot hears it and finds Arthur.",
        steps: [{ click: '[data-act="1"]', settle: 1700 }],
      },
      {
        tab: "Confirm",
        icon: "user-circle-check",
        title: "Confirm, don't type",
        note: "One tap confirms the patient, and it finds the spirometer nearby on its own.",
        steps: [{ click: '[data-act="3"]', settle: 1500 }],
      },
      {
        tab: "Missing",
        icon: "question",
        title: "Only what's missing",
        note: "It asks for the one thing it can't know: his height. Everything else is already filled in.",
        steps: [{ click: '[data-act="4"]', settle: 500 }],
      },
      {
        tab: "Correct",
        icon: "pencil-simple",
        title: "Correct it by voice",
        note: "Say a value to correct it, or nudge it with a slider. Either way, nothing is saved until you confirm.",
        steps: [{ click: '[data-act="5"]', settle: 1100 }, { point: '[data-act="6"]' }],
      },
      {
        tab: "Start",
        icon: "play-circle",
        title: "You stay in charge",
        note: "Nothing starts until the clinician says so. Then the test runs, and every step can be undone.",
        steps: [{ click: '[data-act="6"]', settle: 500 }, { click: '[data-act="7"]', settle: 1200 }],
      },
    ],
  },

  "agent-console": {
    accent: "#0f7a6a",
    address: "app.relayclaims.example/control-room",
    reset: "[data-reset]",
    pad: false,
    chapters: [
      { tab: "Pipeline", icon: "flow-arrow", title: "Five agents, one claim", note: "Intake to denials, laid out with counts. Anyone can see where work is piling up without asking a bot.", steps: [{ click: '[data-dot="1"]', settle: 3600 }] },
      { tab: "Denial loop", icon: "arrows-clockwise", title: "A loop gets a person", note: "Denied three times for the same reason, the claim stops retrying, raises its hand, and says what was tried.", steps: [{ click: '[data-dot="2"]', settle: 3400 }] },
      { tab: "Fix", icon: "lightbulb", title: "A fix, with its confidence", note: "The agent suggests a fix and shows how sure it is. The decision stays with a person.", steps: [{ click: '[data-dot="3"]', settle: 1800 }] },
      { tab: "Approve", icon: "check-circle", title: "One approval, under your name", note: "Approve and the claim goes back in the pipeline, logged with your name and the time. It can be undone.", steps: [{ click: '[data-dot="3"]', settle: 300 }, { click: "[data-approve]", settle: 2400 }] },
      { tab: "Take over", icon: "hand", title: "Or take it over", note: "Not convinced? Take the claim. The agents stop touching it until you hand it back.", steps: [{ click: '[data-dot="3"]', settle: 300 }, { click: "[data-take]", settle: 2000 }] },
    ],
  },

  // HH: the cursor clicks the window's own tabs, the way a buyer browses.
  "site-tour": {
    accent: "#9a6b2f",
    address: "hhglobalcompany.com",
    chapters: [
      {
        tab: "Home",
        icon: "house",
        title: "One promise",
        note: "The home page says what they make and gives one way in: view the collection or ask for a quote.",
        steps: [{ tab: true }, { run: '[data-k="home"]' }],
      },
      {
        tab: "Catalogue",
        icon: "squares-four",
        title: "A trade catalogue",
        note: "Products by catalogue number, with style counts and material, the way wholesale buyers read.",
        steps: [{ tab: true }, { run: '[data-k="catalogue"]' }],
      },
      {
        tab: "Proof",
        icon: "chart-bar",
        title: "Proof up front",
        note: "The numbers a buyer checks first sit on the home page, not on a buried about page.",
        steps: [{ tab: true }, { run: '[data-k="about"]' }],
      },
      {
        tab: "How it works",
        icon: "path",
        title: "What happens next",
        note: "Spec to shipped in four steps, so a first-time buyer knows what follows a request.",
        steps: [{ tab: true }, { run: '[data-k="process"]' }],
      },
      {
        tab: "Quote",
        icon: "clipboard-text",
        title: "Several products, one quote",
        note: "Each line with category, type, colour, quantity and a reference photo. That's how a wholesale order is described.",
        steps: [{ tab: true }, { run: '[data-k="quote"]' }],
      },
    ],
  },
};
