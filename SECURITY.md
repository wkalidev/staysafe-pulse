# Security Policy

## Reporting a vulnerability

Please **do not open a public issue** for security problems.
Use GitHub's private reporting instead: **Security → Report a vulnerability** on this repository.

Include what you found, how to reproduce it, and the impact you expect. You'll get a reply as soon as possible.

## What's in scope

- Anything that could let the window reach Node.js, the SmartSpectra SDK, or the API key.
- Ways to open the camera without the user pressing *Start camera*, or to keep it running after *Stop camera*.
- Anything that stores or sends video, images or vital-sign values.
- Bypasses of the Content-Security-Policy, the `app://` protocol checks, or the IPC origin checks.

## How the app is hardened

- The API key is read from `.env` by the main process only and is never sent to the window.
- `contextIsolation`, `sandbox`, no `nodeIntegration`, and a minimal typed preload API.
- Strict CSP (`default-src 'none'`, no inline scripts or styles, no network).
- All permission requests denied; navigation and pop-ups blocked; no application menu.
- Every IPC handler checks that the call comes from the app's own origin.

The Presage SmartSpectra SDK is a third-party dependency. Report SDK issues to Presage at <support@presagetech.com>.
