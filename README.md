Launchpad is an internal ThinkFortIP tool that centralizes everyday apps, links, and environments into a single dashboard.

## Features

- Brand icon tiles powered by assets in `public/icons`
- Searchable tool grid
- Light/Dark mode with persisted preference
- Quick access to QA/Production/Admin environments

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `src/app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Notes

- Icons live in `public/icons`. Add new SVG/PNG files there and reference them from `src/app/page.js`.
- Dark mode preference is stored in `localStorage` under `launchpad.darkMode`.
