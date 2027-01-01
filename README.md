# Jarvis-Ai
Personal Ai assistant and content creation dashboard

## JARVIS 1.1

A mobile-first static PWA. No build step, paid dependencies, accounts, analytics or paid API calls. Serve this directory via HTTPS or use `python3 -m http.server 8000 --bind 127.0.0.1` for development and visit http://127.0.0.1:8000/. Opening index.html directly cannot install the service worker.

- Home shows the local time greeting, animated canvas and most recently updated projects. Tap the command bar and type “new note”, “new prompt”, “new project”, a section name or saved text. Enter selects the first match.
- More opens every section. Projects includes a shortcut to Notes. Tap a saved record to edit, copy or delete it.
- Image Studio, AI Assistant and AI Agents save reusable prompts. Video Studio and App Builder save project plans. Image and video generation, voiceover, code execution and automation are disconnected.
- Settings controls animation and text previews and exports a plain JSON copy. No import or cloud sync. Keep exports private. Browser storage is local to the origin and can be lost when clearing data or removing the app. Other apps on the same origin could access it. Avoid storing secrets. Use the installed app consistently.
- Open the site in iPhone Safari, tap Share, Add to Home Screen, Open as Web App and Add. Open once online to cache files. 

## Maintenance and verification

The shell is in index.html and style.css. app.js handles hash routes, dialogs and localStorage. orb.js manages motion and canvas cleanup. Increment the cache version in sw.js whenever shipping changed assets, and update its file list for new assets. Close old tabs to activate an updated worker.

For a repeatable smoke test, copy this folder into an empty directory as Jarvis-Ai. Move smoke.html to the parent beside Jarvis-Ai. Serve the parent on a fresh localhost port. Open /smoke.html in a disposable browser profile. It writes test records and refuses existing JARVIS data. Check the tab title for PASS. For offline verification, stop the server when the title reads ReadyOffline during the four-second pause. Verify clipboard, export, keyboard, safe areas and installation separately on a real iPhone.

## Roadmap

1. Validate standalone Safari use and offline reopening on the target phone.
2. Add backup restoration with validation and conflict handling.
3. Evaluate approved AI providers, cost limits and server-side key storage before connecting any generation features.

## Hosting readiness

This project works at /Jarvis-Ai/ without a build or a custom Actions workflow. The release source can be the jarvis-v1 branch at /(root). Publishing this branch makes future pushes to it live. The shell and greeting would be public. The app has no authentication. Browser records are never included in the repository.

The WebKit smoke suite covers 320, 375, 390, 430, 768, 844 and 1440 px widths, navigation, draft forms, editing and deleting records, preferences, manifest and icons, and offline reopening. A short viewport check approximates the keyboard. Use a physical iPhone to check actual keyboard positioning, standalone mode, system clipboard and file downloads.


## Assistant

On Wi-Fi, enter a short question and tap Load AI & send. The module worker downloads Transformers.js 3.8.1 from jsDelivr and SmolLM2-360M-Instruct Q4 from Hugging Face. These providers receive normal download requests. Text generation runs locally with single-threaded WASM, with one previous exchange for context. No project access or automatic actions. The model may give incorrect answers. The chat lasts until reload or Clear. Stop releases the worker. Browser memory and cache eviction can prevent inference or require another download. Offline tests cover the shell only.

For larger tasks use Copy message, Open ChatGPT, paste and send. This uses the separate ChatGPT interface. No keys or prompts are placed in a URL. Test both paths on iOS, including cancel, retry and reopening after the previous service worker is closed.
