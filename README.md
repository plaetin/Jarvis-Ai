# Jarvis-Ai
Personal Ai assistant and content creation dashboard

## JARVIS 2 development

A mobile-first static PWA. No build step, paid dependencies, analytics or client-side provider keys. Serve this directory via HTTPS or use `python3 -m http.server 8000 --bind 127.0.0.1` for development and visit http://127.0.0.1:8000/. Opening index.html directly cannot install the service worker.

- Home shows the local time greeting, animated canvas and most recently updated projects. Tap the animated orb for voice or Type to JARVIS for text. The command bar remains for project navigation: type “new note”, “new prompt”, “new project”, a section name or saved text. Enter selects the first match.
- More opens every section. Projects includes a shortcut to Notes. Tap a saved record to edit, copy or delete it.
- Image Studio and AI Agents save reusable prompts. Video Studio and App Builder save project plans. Media generation, voiceover, code execution and automation are disconnected.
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

Deploy only worker/ using Wrangler (npx wrangler deploy from that folder) on Workers Free. The configuration provisions the AI binding and a SQLite Durable Object for one owner. Set OWNER_PASSWORD as a Cloudflare encrypted secret with a unique random password of at least 24 characters. Missing configuration fails closed. Never commit a secret. Set workerOrigin in chat.js to the public HTTPS Worker origin without a trailing slash before release. Preserve the Pages origin, manifest and path. For local checks run node worker/test.mjs with Node 24. The tests use an in-memory database and no live inference.

On Home, open Type to JARVIS, expand Connect JARVIS, and open Owner sign-in in a separate browser window. Copy the two-minute single-use code back to Connect. Only a one-hour session token stays in app memory. Reopening may require sign-in. Connecting again replaces the previous session. Disconnect revokes a reachable session. No cross-site cookies. Use a trusted device and avoid untrusted apps sharing this Pages origin. Local history is readable without login, separate from jarvis.v1 and excluded from export. Delete chats individually. Sending shares up to 15 recent messages (24,000 characters total) with Workers AI. The Worker stores no transcripts. Network access is required to generate.

Fixed UTC windows allow six sends per minute and 60 per day, with 1,024 output tokens per call. Cloudflare account quotas can stop requests sooner. The provider adapter is generate() in worker/worker.mjs. Return a compatible SSE stream when replacing it. No billing is required. Test a real response, follow-up, cancellation, offline reopening and reconnect on the target device before rollout. Close all app windows after the updated shell downloads and reopen without uninstalling or clearing site data.

The optional on-device model remains available under Home → Optional on-device AI. The local model downloads about 420 MB on first use. Its conversation stays in memory only. Cache v6 includes the orb and Realtime transport. The separate Assistant tab and external ChatGPT chat link were removed.


## JARVIS Core · home interaction

Tap the orb to start a voice session, or use Type to JARVIS to type on the same dashboard. You will see standby, listening, thinking, speaking and error states. Mute stops browser recognition, Interrupt cancels generation or spoken playback, and End voice releases audio resources. Leaving Home or backgrounding the app ends the microphone session. Conversation transcripts can be hidden without deleting them.

- **Connected:** Cloudflare Workers AI is the existing text provider. Where Web Speech recognition and speech synthesis are available, browser voice captures a spoken turn, sends its transcript to the existing text endpoint, speaks the returned reply, and listens for another turn. This is turn-based, not full-duplex Realtime. Recognition may be processed by the device/browser speech provider. Some Safari/iPhone Home Screen environments do not support recognition or reliable autoplay; text fallback remains accessible. Browser speech events drive the free-mode animation, rather than raw audio levels.
- **Signed out:** demo sends an explicit explanatory notice, not generated AI. Demo records are temporary; signed-in chat history and saved projects/notes retain their existing storage keys.
- A legacy #assistant URL lands on Home; searches and saved prompts now open the inline Home chat. The existing separate owner sign-in page is used only to authenticate; no external assistant chat window is opened.
- New service worker cache v6 is installed when the updated app loads. Close all JARVIS windows and reopen; don't uninstall or clear site data.

### Optional OpenAI Realtime — prepared, NOT enabled

The source adds a WebRTC client (realtime.js), owner-authenticated /voice-status and /realtime SDP endpoints, and server-side billing gate. The Worker source retains the phase-2 login handling improvements. The current deployed Cloudflare text endpoint does not need to change for this dashboard update.

DO NOT enable this until the owner explicitly authorizes paid API usage. There is no OpenAI key in the repository; the Worker refuses to call OpenAI without both a server-side OPENAI_API_KEY secret and REALTIME_ENABLED=true. The backend checks the existing owner token, validates the SDP offer, limits voice-session starts and sends the offer through OpenAI's unified WebRTC signaling endpoint; no permanent credential or ephemeral key is sent to the browser. A button for the separately billed voice engine appears only when /voice-status reports enabled. The browser asks for billing confirmation before starting each session, and closes a session after five minutes as a convenience; client timers and session-start limits are not a hard billing cap. Review current API pricing, configure provider-side budget controls, and test on a physical iPhone before approval. The server-side Realtime integration has been tested with mocked requests only.

Official implementation guide: https://developers.openai.com/api/docs/guides/voice-webrtc

### Core verification

Run `node tests/core.test.mjs`, `node tests/chat.test.mjs`, `node tests/realtime.test.mjs`, and `node worker/test.mjs` (Node 24). Tests use mocked browser audio and network APIs. The local smoke page has been adapted for the home-only navigation and v6 cache, but still needs a browser run. Run it on localhost, then verify touch/keyboard behavior, microphone permission and voice playback in Safari and the installed iPhone web app.

If an old app shell remains visible after Pages updates, open refresh.html from the same browser, tap Update now, wait for “Update ready”, then Open JARVIS. This replaces the offline files only. It does not clear localStorage or user records.
