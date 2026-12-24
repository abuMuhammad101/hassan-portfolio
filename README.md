# Hassan Khan — Portfolio

Personal portfolio for Muhammad Hassan Khan, Senior Product Designer — five in-site case studies, an ATS-formatted resume with a generated PDF download, light/dark theming.

## Stack

Astro (static output) + vanilla CSS, deployed to Vercel. No React/Tailwind — the design is intentionally hand-tuned and minimal.

See [design.md](./design.md) for the full design system.

## Development

```bash
npm install
npm run dev
```

## Resume PDF

The `/resume` page is the single source of truth. Regenerate the downloadable PDF after editing `src/data/resume.ts` or `src/pages/resume.astro`:

```bash
npm run resume:pdf
```

This spins up a local server, prints `/resume/` to PDF via Playwright, and writes `public/resume.pdf`. Committed as a static asset rather than generated on every Vercel build.

## Message bubble

The bubble at the bottom right (`src/components/ChatWidget.astro`) sends each message to Hassan's inbox through [Web3Forms](https://web3forms.com). It needs one environment variable, read at build time:

```
PUBLIC_WEB3FORMS_KEY=your-access-key
```

Set it in the Vercel project settings (and in a git-ignored `.env` for local work), then redeploy. The key only allows sending to the address it was created for, and it is visible in the built page by design. Without it, the bubble tells visitors the message didn't send and shows the email address.

## Deploy

Import this repo at [vercel.com/new](https://vercel.com/new) — Astro is auto-detected, no config needed.
