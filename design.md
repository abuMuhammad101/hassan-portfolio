# Design language

The reference this was pixel-matched from is a restrained, editorial personal site: one centered column, almost no chrome, type and whitespace doing all the work. This document is the system extracted from it — tokens and components, not a copy of the source's identity (logo mark, wordmark, copy voice are original to this site).

## Palette

Warm, not neutral-gray. A pure `#000`/`#fff` pair reads sterile; a slight warm bias reads considered.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#FAFAF8` | `#121210` | Page background |
| `--bg-raised` | `#FFFFFF` | `#1B1A17` | Work-preview frames, raised surfaces |
| `--ink` | `#1A1A18` | `#F2F1EA` | Headings, name, primary text |
| `--ink-secondary` | `#55534C` | `#B8B6AC` | Body paragraphs |
| `--ink-muted` | `#8C8A81` | `#706E64` | Section labels, dates, company names |
| `--rule` | `#E5E3DC` | `#2A2924` | Hairline dividers |

Each case study carries its own accent, pulled from the project's real brand where one exists — never invented for decoration:

| Project | Accent |
|---|---|
| HH Global | `#9C6B1F` (their actual warm brass/gold token) |
| Cookiya | `#6B5B95` (Fraunces-adjacent plum) |
| motions | `#3A7D5C` (quiet green) |
| Inventory Management Tool | `#2E8C96` (teal) |
| Online Exam Preparation | `#A23E6B` (berry) |
| Landlord Mobile App | `#B5533C` (terracotta) |
| Pure Prep (Meal Wallet) | `#7A8C2E` (olive) |

Two work sections, same component: **selected work** (the AI-adapted proof-of-work — five products built this year with Claude Code as a real part of the process) and **product design** (earlier agency case studies, imported from the existing Notion portfolio). Same card system, same full-bleed horizontal scroller — the distinction is content, not treatment.

## Type

**Inter** for everything. **IBM Plex Mono** for anything tabular: experience dates, case-study meta lines, stack tags. Both loaded from Google Fonts — reliable, no self-hosting fragility, and the weights that matter (400/500/600) are all that's loaded.

| Token | Size | Line-height | Use |
|---|---|---|---|
| `--text-xs` | 12px | 1.5 | Footer, fine print |
| `--text-sm` | 14px | 1.5 | Section labels (lowercase), meta |
| `--text-base` | 16px | 1.7 | Body copy |
| `--text-lg` | 18px | 1.6 | Intro paragraph |
| `--text-xl` | 22px | 1.4 | Case-study section headings |
| `--text-2xl` | 28px | 1.3 | Case-study title |

Section labels (`selected work`, `experiences`, `services`, `stack`, `contact`) are lowercase, `--ink-muted`, `--text-sm`, no letter-spacing tricks — the reference's restraint comes from *not* decorating labels, not from adding small-caps or tracking.

## Layout

- Single centered column, `max-width: 680px`
- Vertical rhythm in multiples of 8px; section gaps are large (64–96px) — the whitespace is the structure, not a rule or a card border
- No shadows. No card borders except the work-preview frames and the case-study accent rule
- Mobile: same column, tighter margins, no layout change — this design doesn't need a different mobile pattern

## Components

- **Header** — a small original two-shape monogram (not the reference's logo) + theme toggle (sun/moon), same row
- **Intro** — plain paragraphs, key nouns (name, role, current employer) as understated underlined inline links where they have somewhere to go
- **Work scroller** — horizontal snap-scroll of `--bg-raised` frames, each showing a device-style preview; peeks past the viewport edge on wider screens so it visibly continues
- **Timeline** — two-column list: date range in `--ink-muted` mono, role + company inline (role in `--ink`, company in `--ink-muted`)
- **Link list** — plain stacked list, no bullets, no icons (services / stack / contact all use this one pattern)
- **Footer** — one line: location + local UTC offset, real and current

## Motion

The theme toggle's color transition (200ms) and the work scroller's native CSS scroll-snap, plus one deliberate addition: a slow, staggered slide-up-and-fade as content enters the viewport (`.reveal` / `.reveal.is-visible` in `global.css`, driven by one shared `IntersectionObserver` in `Base.astro`). Above-the-fold content (the intro, each case study's header) stays static — reveal only applies to what you actually scroll to. Kept gentle on purpose: 700ms, 20px of travel, per-item stagger on cards and timeline rows. Respects `prefers-reduced-motion`.


### Case-study previews

Every preview uses one player, `StoryPlayer.astro` with `src/scripts/player.ts`. Don't build another play button.

- **The button says what it will do:** Play, Pause, Resume, Continue, Resume tour, Watch again. One segment per chapter fills as it plays.
- **The controls are always in sight.** While the end of a preview is below the fold, the bar floats at the bottom of the screen with the chapter's title in it, then settles under the preview with the full caption. Most laptop windows are 640 to 730px tall, so check there, not at 900.
- **Pause holds the frame.** Everything timed inside a preview must be a Web Animation: CSS animations and transitions, or `later()` instead of `setTimeout`, or `glideTo()` for scrolling. Pausing sweeps `getAnimations()`, so a plain timer would keep running.
- **It plays once and rests.** No endless loop beside text someone is reading. Off screen, it holds.
- **Chapters last as long as their caption takes to read,** or as long as the motion needs.
- **Touching a prototype hands it over.** Previews that are only pictures play and pause when tapped, and swipe on a phone.
- **One motion idea each, taken from the product:** Clicker builds its screen from the code; HH Global turns catalogue pages; the pilgrim site travels its route; the therapy record joins a chain; the copilot has a voice line; the claims console follows one claim; isTyme hands the phone over; quick ordering walks one order down both lanes; the SEO site scrolls, stops and reads.
- **Reduced motion:** nothing starts by itself, and chapters change without travel.

## Voice

Direct, factual, first person, short sentences. States what was built and what it did — no adjectives doing the work that a specific detail could do instead.

## The resume page — an intentional exception

`/resume` doesn't use the system above. It's built to match Hassan's own existing resume design instead: **Playfair Display** (italic, `--resume-accent` violet `#7C3AED`) for the name, **Lora** for everything else, a light violet-tinted contact band with inline icons (envelope, LinkedIn, pin, phone), and a two-column body with a dashed divider — Work Experience on the left, Education/Portfolio/Skills/Languages on the right, running paragraphs rather than bullet lists. The one deliberate override for print: the two-column layout flattens to one column in the generated PDF, since a genuine multi-column layout is the one pattern ATS parsers reliably get reading-order wrong on. Everything else (color, type, icons) carries through unchanged — none of it touches text extraction.

## The memoji on the message button

Hassan's 3D memoji lives in the "Message me" button on every page (`ChatWidget.astro`, `src/scripts/memoji/`). It is there to make one person visible at the moment of asking, not to collect clicks.

- **It waves now and then.** Once shortly after arriving, then with nine seconds of rest after each wave, on desktop and phones. It rests while someone scrolls, types or has the window open, and for the rest of the page once the greeting is dismissed.
- **It speaks up once, and only when it's likely to be welcome.** After 12 seconds and most of a page, or 30 seconds of reading on a desktop, and only in a pause. It stays quiet while a contact card is in view, while someone is typing, and for a month after being dismissed.
- **It asks for little.** The line is "Bring me the messy problem. I like those.", the step is "half a sentence", and the first words are already in the box.
- **It looks where the visitor should look.** The eyes follow the pointer, then the line being written, then come back up when the writing stops.
- **It ends well.** A sent message gets a wave and a wider smile. An error gets a tilted head and no smile.
- **It costs little.** The page ships two small pictures, head and hand, 6 KB together, and phones wave with those. The 3D code and the 640 KB model load when the browser is idle on a desktop, and on a phone only when the window opens. It draws only while something moves. Data saver keeps the pictures. With reduced motion nothing waves: the raised hand fades in and out, and only when someone reaches for the button.

The model is built in Blender from scripts kept outside this repo; `public/memoji/memoji.glb` is the light copy (900 beard strands, meshopt compressed). `still.webp` is the same view at rest, and `hand.webp` the raised hand on its own.

## The noise dial

The headline is "Less noise", so the home page lets the visitor do it. `src/components/hero/Noise.astro` buries the hero board under the clutter most software ships with, and one dial takes it away.

- **It plays once, on arrival.** After the desk, the board is buried for a breath, then the dial turns itself down. From then on it belongs to the visitor.
- **The words reward the hand.** On its own it only counts. Turned by hand, each piece says why it was cut. Those lines are the point: they are design decisions in one sentence.
- **Rest is calm.** The board without the script, with reduced motion, or on the way back from another page is the clean one.
- **The clutter is the only ugly thing on the site,** and it is built that way on purpose: bevels, title bars, five colours at once. Nothing else may borrow from it.

The same idea carries into the case studies: "Full story" or "Less noise", each with its reading time counted from the words. The choice stays for the visit, and `?read=short` on any case link opens the short one.

## Finding the site

- Canonical links, the sitemap and share pictures use `https://www.hassank.space`, the address that answers. The bare domain redirects there.
- Each case study has its own share picture in `public/og/`. Run `npm run og` after adding a case or changing its line in `work-index.ts`.
- A case page's badge comes from `status` in `work-index.ts`. "Live" is only for things a visitor can open.

## Asking for the work

- **One offer, changing words.** The header button, the panel after the work and the footer link each cycle through what someone might need: a product, a website, an app. Letters roll out as the next phrase rolls in (`src/scripts/swap.ts`). It waits while pointed at or focused, and the message box opens with the first line for the phrase that was showing.
- **Neighbours never move.** Each changing phrase sits in room held for the longest one. In the panel the word is a selected layer, and its frame refits.
- **The gauge** on the noise dial is a row of fine marks that rise around a small lit knob. The knob breathes until someone takes hold of it. A native slider lies over it.
- **The four beliefs replay** while they are on screen. Pointing at one holds its finished scene.
- **Nothing in the footer sits under the message button,** including the waving hand.
- **The reading switch shows its working.** Beside the switch is the case study in miniature, one bar per paragraph, as long as its real word count. "Less noise" cuts it there first, and the time and word count follow. Both are counted from the content, never typed in.
- **The phone header keeps three things:** the mark, the changing button and a menu. Work, Resume, Contact and the light/dark switch fly out from under it. Wider screens show the links in the pill.
