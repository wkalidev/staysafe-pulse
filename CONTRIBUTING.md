# Contributing to Stay Safe Pulse

Thanks for helping people hang up before the pressure wins. 💚

## Quick start

```bash
npm install
npm run dev:sim     # simulated data, no camera, no API credits
npm run check       # lint + typecheck + tests
```

Use `npm run dev:sim` for almost everything. Real SDK sessions cost Presage credits, so keep them short and only for integration checks.

## Ground rules

- **Consent first.** The camera never opens before the user presses *Start camera*. Every new flow must keep a visible *Stop camera*.
- **Nothing leaves the device.** No storage of video, images or vital-sign values. No new network calls from the app.
- **No medical language.** Say "your pulse went up", never anything that sounds like a diagnosis. `tests/wording.test.ts` enforces this.
- **Accessible by default.** Keyboard reachable, visible focus, AA contrast, and every animation needs a `prefers-reduced-motion` fallback.
- **Pure logic stays pure.** Detection rules live in `src/core/` with no Electron or SDK imports, and come with Vitest tests.

## Commits

Small, focused, [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`. Each commit should pass `npm run check`.

## Pull requests

1. Branch from `main`.
2. Add or update tests for any change in `src/core/`.
3. If the UI changes, run `npm run screenshots` and include before/after images.
4. Describe how you tested it (simulated or real session, and for how long).
