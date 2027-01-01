# Jarvis-Ai
Personal Ai assistant and content creation dashboard

## JARVIS 2 development

A mobile-first static PWA. No build step, paid dependencies, analytics or client-side provider keys. Serve this directory via HTTPS or use `python3 -m http.server 8000 --bind 127.0.0.1` for development and visit http://127.0.0.1:8000/. Opening index.html directly cannot install the service worker.

- Home shows the local time greeting, animated canvas and most recently updated projects. Tap the command bar and type “new note”, “new prompt”, “new project”, a section name or saved text. Enter selects the first match.
- More opens every section. Projects includes a shortcut to Notes. Tap a saved record to edit, copy or delete it.
- Image Studio, AI Assistant and AI Agents save reusable prompts. Video Studio and App Builder save project plans. Media generation, voiceover, code execution and automation are disconnected.
- Settings controls animation and text previews and exports a plain JSON copy. No import or cloud sync. Keep exports private. Browser storage is local to the origin and can be lost when clearing data or removing the app. Other apps on the same origin could access it. Avoid storing secrets. Use the installed app consistently.
- After hosting approval and HTTPS setup, open the site in iPhone Safari, tap Share, Add to Home Screen, Open as Web App and Add. Open once online to cache files. No deployment is configured here.

## Maintenance and verification

The shell is in index.html and style.css. app.js handles hash routes, dialogs and localStorage. orb.js manages motion and canvas cleanup. Increment the cache version in sw.js whenever shipping changed assets, and update its file list for new assets. Close old tabs to activate an updated worker.

For a repeatable smoke test, copy this folder into an empty directory as Jarvis-Ai. Move smoke.html to the parent beside Jarvis-Ai. Serve the parent on a fresh localhost port. Open /smoke.html in a disposable browser profile. It writes test records and refuses existing JARVIS data. Check the tab title for PASS. For offline verification, stop the server when the title reads ReadyOffline during the four-second pause. Verify clipboard, export, keyboard, safe areas and installation separately on a real iPhone.

## Roadmap

1. Validate standalone Safari use and offline reopening on the target phone.
2. Add backup restoration with validation and conflict handling.
3. Validate owner pairing, live Gemma streaming and iPhone keyboard behavior before releasing chat.

## Hosting readiness

This project works at /Jarvis-Ai/ without a build, external libraries or a custom Actions workflow. The existing Pages release source is the jarvis-v1 branch at /(root). Publishing this branch makes future pushes to it live. The shell and greeting would be public. The dashboard is public. Chat inference requires owner authentication. Browser records are never included in the repository.

The WebKit smoke suite covers 320, 375, 390, 430, 768, 844 and 1440 px widths, navigation, draft forms, editing and deleting records, preferences, manifest and icons, and offline reopening. A short viewport check approximates the keyboard. Use a physical iPhone to check actual keyboard positioning, standalone mode, system clipboard and file downloads.

## Phase 2 · owner chat

Deploy only worker/ using Wrangler (npx wrangler deploy from that folder) on Workers Free. The configuration provisions the AI binding and a SQLite Durable Object for one owner. Set OWNER_PASSWORD (or Owner_password) as a Cloudflare encrypted secret with a unique random password of at least 16 characters. Missing configuration fails closed. Never commit a secret. Set workerOrigin in chat.js to the public HTTPS Worker origin without a trailing slash before release. Preserve the Pages origin, manifest and path. For local checks run node worker/test.mjs with Node 24. The tests use an in-memory database and no live inference.

In Assistant, open Owner sign-in in a separate browser window. Copy the two-minute single-use code back to Connect. Only a one-hour session token stays in app memory. Reopening may require sign-in. Connecting again replaces the previous session. Disconnect revokes a reachable session. No cross-site cookies. Use a trusted device and avoid untrusted apps sharing this Pages origin. Local history is readable without login, separate from jarvis.v1 and excluded from export. Delete chats individually. Sending shares up to 15 recent messages (24,000 characters total) with Workers AI. The Worker stores no transcripts. Network access is required to generate.

Fixed UTC windows allow six sends per minute and 60 per day, with 1,024 output tokens per call. Cloudflare account quotas can stop requests sooner. The provider adapter is generate() in worker/worker.mjs. Return a compatible SSE stream when replacing it. No billing is required. Test a real response, follow-up, cancellation, offline reopening and reconnect on the target device before rollout. Close all app windows after the updated shell downloads and reopen without uninstalling or clearing site data.

The Assistant also retains the optional JARVIS 1.1 on-device model and manual ChatGPT handoff under On-device AI & ChatGPT. The local model downloads about 420 MB on first use. Its conversation stays in memory only. Cache v4 includes both chat clients.
