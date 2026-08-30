# Jarvis Pro AI — OpenAI + Netlify

This version replaces the old OpenRouter/GLM backend with OpenAI's Responses API.

## Fixes in this update

- **robots.txt / sitemap.xml were never deployed.** Vite only copies files that live in a `public/` folder into the production build — these two files sat at the project root, so they 404'd on the live site (Netlify's SPA redirect served `index.html` instead), which quietly broke search-engine indexing. They're now in `public/` alongside a favicon and web manifest, and all four show up in `dist/` on build.
- **Streaming could leak non-text content.** The edge function had a fallback that forwarded *any* SSE event containing a `delta` string, not just real answer text — so refusal, reasoning, or function-call deltas could bleed into the visible reply. It now only forwards `response.output_text.delta` events.
- **Faster replies.** The backend now requests low reasoning effort (`reasoning.effort`, configurable via `OPENAI_REASONING_EFFORT`) on top of the already-fast `gpt-5.6-luna` model, so everyday chat messages stream back with less delay.
- **SEO extras.** Added a favicon/site icon, `site.webmanifest`, Open Graph + Twitter image tags, `og:locale` for the EN/UR toggle, and a `<lastmod>` date on the sitemap entry.

## Files changed

- `netlify/edge-functions/chat.ts` — secure server-side OpenAI connection with streaming
- `src/App.jsx` — improved UI, OpenAI connection status, copy button, creator badge
- `src/styles.css` — visual polish, responsive layout, creator badge, feature chips
- `index.html` — SEO metadata, Open Graph, Twitter metadata, canonical URL, JSON-LD
- `.env.example` — OpenAI environment variables
- `robots.txt` + `sitemap.xml` — basic search-engine visibility
- `netlify.toml` — Netlify Edge Function routing

## Netlify setup

Add these environment variables:

`OPENAI_API_KEY` = your OpenAI secret API key

`OPENAI_MODEL` = `gpt-5.6-luna`

`OPENAI_MAX_OUTPUT_TOKENS` = `900`

Do not put the OpenAI API key inside React, `App.jsx`, HTML, CSS, or any file served to visitors.

## Deploy

1. Push these files to your GitHub repository.
2. Netlify will build with `npm run build`.
3. Add the environment variables in Netlify.
4. Trigger a new deploy.
5. Open the website and send a message.

## Local

Use Netlify's local development environment so `/api/chat` is available:

`npm install`

`netlify dev`

The real API key should stay in a local `.env` file or Netlify environment variables and should never be committed.
