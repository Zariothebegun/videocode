# videocode

A mobile web app with an English UI and a 430px phone layout.
The user types an idea. An AI writes an explainer video as code plus a few sentences.
The phone browser plays it with voice (Edge TTS) and music.

## Run

```
npm ci
npm run dev      # http://localhost:3000
npm run build    # type check + production build -> dist/
```

## Stack

- React 19 + TypeScript + Vite 6
- Plain CSS in `src/styles.css` (dark #0a0a0a + lime #ccf23e)
- Fonts: Inter Tight / Inter (fontsource). Icons: lucide-react. Video mux: webm-muxer
- No database. Data stays in the browser (IndexedDB + localStorage)
- No API keys in the code. The serverless worker reads them from site secrets

## Layout

- `index.html`, `src/main.tsx` - entry
- `src/App.tsx` - home, Explore, Create and Videos tabs, bottom nav, sheets
- `src/PlayerScreen.tsx` - player: Edit sheet (one prompt) and Next episode sheet
- `src/styles.css` - design tokens and all styles
- `src/generator/prompts.ts` - system and user prompts for the LLM
- `src/generator/plan.ts` - turns the idea into a plan (scenes, cues)
- `src/generator/video.ts` - turns the plan into code for the video
- `src/generator/edit.ts` - range-based edit (`buildEdit` with `range`, `keepCues`,
  `scenes`, `instruction`). Base for the sentence editor
- `src/generator/pipeline.ts`, `api.ts`, `audio.ts`, `storage.ts`, `styleCatalog.ts`,
  `uploads.ts`, `ideas.ts`, `aspect.ts` - pipeline, AI calls, voice, persistence,
  2D styles, uploads
- `worker/worker.js`, `worker/edge-gec.js` - serverless worker. It proxies the AI
  calls and keeps the API keys on the server. A missing key returns
  `AI_NOT_CONFIGURED`
- `public/` - 2D style samples (.webp / .webm), featured clips and the render
  worker (`render-worker.js`)
- `mockups/editor.html` - phone mockups of the planned sentence editor (not in the app)

## State (2026-12-30)

Done: home, Explore, Create, Videos tab (v13), player with Edit (one prompt) and
Next episode, 2D styles, voice + music, local persistence. Built and live.

Next idea (mockups only, NOT in the app): a sentence editor.

1. Editor: video preview + list of sentences. The words are the timeline.
   Tap a sentence -> "Change sentence N", or "+ Add".
2. "Change sentence": editable text, quick chips (Shorter / Simpler / Funnier /
   More detail), toggles "New picture" and "Keep the same narrator" (maps to
   `keepCues` in `edit.ts`), button "Make the change" - only that sentence changes.
3. Versions: compare Original vs New (drag), list v1/v2/v3 with Latest, Export.

## Rules

- Keep the bottom nav: Explore / Create / Videos
- App name is "videocode" (not "openanime")
- Only 2D styles
- The UI is in English
- Never put API keys or secrets in the repo
