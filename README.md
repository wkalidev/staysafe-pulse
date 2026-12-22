<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/logo-light.svg">
  <img alt="Stay Safe Pulse" src="assets/logo-dark.png" width="460">
</picture>

<h3>Stay Safe Pulse</h3>
<p><b>Hang up before the pressure wins.</b><br>A webcam app that warns you when a scam call makes your pulse jump.</p>

<img alt="Stay Safe Pulse banner" src="docs/banner.png" width="100%">

<p>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-D6F048?style=flat-square&labelColor=0C1022"></a>
  <img alt="Node 20+" src="https://img.shields.io/badge/node-20%2B-D6F048?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=0C1022">
  <img alt="Electron 45" src="https://img.shields.io/badge/electron-45-D6F048?style=flat-square&logo=electron&logoColor=white&labelColor=0C1022">
  <a href="https://github.com/Presage-Security/SmartSpectra"><img alt="Presage SmartSpectra" src="https://img.shields.io/badge/Presage-SmartSpectra-D6F048?style=flat-square&labelColor=0C1022"></a>
  <a href="https://dev.to/challenges"><img alt="DEV challenge" src="https://img.shields.io/badge/DEV-challenge-D6F048?style=flat-square&logo=devdotto&logoColor=white&labelColor=0C1022"></a>
  <a href="https://github.com/wkalidev/staysafe-pulse/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/wkalidev/staysafe-pulse/ci.yml?branch=main&style=flat-square&label=CI&labelColor=0C1022"></a>
</p>

<p><a href="https://www.youtube.com/watch?v=5RhAiOIG0wQ"><b>▶ Watch the demo video</b></a></p>

</div>

Phone scams run on pressure: *"your account will be frozen in 10 minutes"*, *"read me the code we just sent you"*.
Your pulse goes up, and that's when people read out codes and move money.
**Stay Safe Pulse** sits on your screen during a suspicious call and gives you a calm, clear nudge to stop and hang up.

<p align="center">
  <a href="https://www.youtube.com/watch?v=5RhAiOIG0wQ"><img alt="Demo video: Stay Safe Pulse in simulate mode, from calibration to a pressure alert" src="https://img.youtube.com/vi/5RhAiOIG0wQ/maxresdefault.jpg" width="760"></a>
</p>

## ✨ How it works

1. 🛡️ **You say yes first.** A consent screen explains what the camera measures and what it never does. The camera stays off until you press *Start camera*.
2. 🧘 **45 seconds of calm.** You sit, look at the camera and breathe normally. The first steady reading takes about 20 seconds; the 45-second countdown starts then. The app takes the median of your pulse and breathing rate as your calm baseline.
3. 📞 **Call mode.** Big live numbers, trends, and a red-flag checklist (*"They asked for a code"*, *"They want me to move money"*…). Ticking two or more flags makes alerts more sensitive.
4. ✋ **The nudge.** If your pulse stays 15+ bpm above your baseline for 10 seconds, or your breathing stays 30% faster, a full-screen message says: *Don't read out any code. Don't move any money. Hang up and call the number on the back of your card.* A 4-4-6 breathing guide helps you slow down.

## 📸 Screenshots

| Consent | Calibration |
| :---: | :---: |
| <img src="docs/screenshots/consent.png" alt="Consent screen" width="460"> | <img src="docs/screenshots/calibration-v2.png" alt="Calibration screen" width="460"> |
| **Call mode** | **Pressure alert** |
| <img src="docs/screenshots/call-v2.png" alt="Call mode" width="460"> | <img src="docs/screenshots/alert.png" alt="Pressure alert with breathing guide" width="460"> |

<sub>Consent, calibration and call mode are captures of a real webcam session with <b>Hide my camera image</b> on (the default), so the self-view shows only the outline. No alert fired in that session, so the alert screenshot still comes from simulated demo values (note its <code>SIMULATED DATA</code> badge).</sub>

> [!NOTE]
> **Privacy & consent**
> - The camera opens only after you press **Start camera**, on every launch. **Stop camera** is always one click away.
> - **Hide my camera image** is on by default: the self-view shows only a dashed outline, and the camera image never even reaches the window. Screen shares and screenshots stay private. The SDK still measures from the camera as usual.
> - **Nothing is recorded or stored.** No video or images are saved or sent. The SDK computes your pulse and breathing on-device, and this app never sends those values anywhere.
> - The SDK does talk to Presage's servers to check the API key and count credit usage. Per Presage's docs, no raw video or vital-sign values are sent.
> - The baseline and the call summary live in memory only and are gone when you close the app. There is nothing to delete.
> - SDK telemetry is **off by default**. If you turn it on, the SmartSpectra SDK sends Presage technical session reports (device, SDK version, frame rates, error codes). Never frames or vital signs.
> - No AI service is used. The SDK's optional LLM Insights feature (`requestInsight`) is never called. Not a medical device. Not for monitoring other people.

## 🔬 How it uses SmartSpectra

| What | How |
| --- | --- |
| **SDK** | `@smartspectra/node-sdk` in the Electron **main process**: `new SmartSpectraSDK({ apiKey, requestedMetrics, enableTelemetry })` |
| **Camera** | `useCamera(CameraSelection.default, { width: 1280, height: 720 })`, then `start()`. The camera is opened natively, so the window needs no camera permission at all. |
| **Metrics** | `[...breathingMetrics, ...cardioMetrics]`. From each `metrics` event, `decodeMetrics()` (from `@smartspectra/node-sdk/messages`) gives `cardio.pulseRate`, `breathing.rate` and `cardio.hrv` (RMSSD, shown for context). |
| **Quality** | Samples are used only when the SDK marks them `stable` (pulse confidence ≥ 40, breathing ≥ 45). Everything else is ignored by the baseline and the alert logic. |
| **Validation hints** | `validationStatus` codes become friendly tips: *"It's a bit dark. Turn on a light or face a window."*, *"Try to keep your head still for a moment."* |
| **Errors** | `error` events show a plain-language banner. Retryable errors get a *Try again* button. Every error also tears the session down. |
| **Lifecycle** | `stopAsync()` + `destroy()` whenever call mode ends, the window is minimized or hidden, the computer sleeps or locks, or the app quits. No credits burn in the background. |
| **Self-view** | `videoOutput` frames are downscaled and mirrored in the main process into a small thumbnail (best effort). With *Hide my camera image* on (the default), only the frame size is sent to the window, never pixels. |

Why not the renderer bridge (`/main`, `/preload`, `/renderer`)? It takes the API key in the renderer. Here the key is read from `.env` by the main process and never crosses into the window.

## 🚀 Setup

Requirements: **Node 24 LTS** (Node ≥ 20 works), Windows x64 (macOS arm64 and Linux x64 should also work), a webcam.

```bash
git clone https://github.com/wkalidev/staysafe-pulse.git
cd staysafe-pulse
npm install
```

1. Get an API key at [physiology.presagetech.com](https://physiology.presagetech.com).
2. Copy `.env.example` to `.env` and paste the key into `SMARTSPECTRA_API_KEY`.
3. Run it:

```bash
npm start          # real camera + SmartSpectra SDK
npm run dev:sim    # simulated data, no camera, no credits (shows a SIMULATED DATA badge)
```

| Script | What it does |
| --- | --- |
| `npm start` | Build and launch the app with the real SDK |
| `npm run dev:sim` | Same UI with synthetic pulse and breathing. Includes a *Simulate pulse jump* button |
| `npm run lint` / `typecheck` / `test` | ESLint, TypeScript, Vitest |
| `npm run screenshots` | Capture simulated demo screenshots at 1280×800 with Playwright, into `docs/screenshots/simulated` |
| `npm run brand` / `banner` | Regenerate the logo, icons, banner and demo placeholder |

> **Credits:** the free Presage plan has 100 credits (about 50 minutes; 1 credit = 30 s). Use `npm run dev:sim` for UI work and keep real sessions short.

## ⚠️ Limitations

- **Camera estimates, not measurements.** Lighting, motion, distance and camera quality all affect the numbers.
- **Not a medical device.** It never diagnoses anything. It only notices that *your* pulse or breathing went up compared with *your* calm baseline.
- **Not a lie detector.** It says nothing about the caller. A fast pulse can come from coffee, stairs or excitement.
- **One person, with consent.** It measures only the person in front of the camera who agreed. It is not for monitoring anyone else.
- A baseline from a moment that was not calm will make the alert less useful. Redo calibration when in doubt.

<details>
<summary><b>🧠 Technical deep dive</b></summary>

### Architecture

```mermaid
flowchart LR
  subgraph Renderer["Window (sandboxed renderer)"]
    UI["Screens<br/>consent · calibration · call · alert · summary"]
    PM["PressureMonitor<br/>src/core/pressure.ts"]
    UI --> PM
  end
  subgraph Preload["Preload (contextBridge)"]
    API["window.pulse<br/>info · start · stop · setTelemetry · copyText · onEvent"]
  end
  subgraph Main["Main process"]
    VC["VitalsController"]
    SDK["SdkSource<br/>@smartspectra/node-sdk"]
    SIM["SimSource<br/>--simulate only"]
    ENV[(".env<br/>SMARTSPECTRA_API_KEY")]
    VC --> SDK
    VC -.-> SIM
    ENV --> SDK
  end
  CAM["Webcam"] --> SDK
  SDK <--> PRESAGE["Presage API<br/>(auth, credits)"]
  UI <--> API <--> VC
```

- The renderer gets **numbers only**: `{ pulse, breathing, hrv, confidence }`, validation codes, status and errors. No key, no SDK, no Node.
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, a strict CSP (`default-src 'none'`, no inline scripts or styles, no network), all permission requests denied, navigation and pop-ups blocked, no app menu.
- The UI is served from a custom `app://` protocol, and every IPC call checks that it comes from that origin.

### Alert logic (`src/core/pressure.ts`)

A pure, deterministic module. Time comes only from the samples, so the same input always gives the same output.

| Rule | Default |
| --- | --- |
| Baseline | Median pulse and median breathing rate over 45 s from the first steady reading, skipping the first 5 s (warm-up readings run high on a real webcam) and low-confidence samples (pulse needs ≥ 5 steady readings, breathing ≥ 2; with fewer, calibration uses pulse only and says so) |
| Smoothing | The shown pulse and the alerts use the **median of the last 5 steady readings**, never a single reading. A gap of more than 5 s keeps the last value on screen, dimmed, marked *updating…* |
| Pulse trigger | ≥ baseline **+15 bpm** (setting: 10 to 25) held for **10 s** |
| Breathing trigger | ≥ baseline **+30%** held for **10 s** |
| Red flags | **2 or more** ticked → pulse threshold **−5 bpm** (never below +5) |
| Hysteresis | The rise only ends when the pulse drops **3 bpm** under the trigger (breathing: 10% of baseline) |
| Gaps | More than **3 s** without a good sample restarts the hold timer |
| Cooldown | **60 s** after an alert. After it, a rise has to last a full 10 s again |

### Tests

```bash
npm test
```

Vitest covers spikes, short spikes, single outliers that must not move the smoothed pulse, noise around the threshold, low-confidence samples, gaps, cooldown, breathing-only and pulse-only baselines, flag weighting, the simulator going through the real monitor, payload decoding with the SDK's own protobuf messages, validation tips, the summary text, and a wording guard that fails the build if the UI ever uses diagnosis-sounding words. Unit tests never start an SDK session.

```bash
npm run test:e2e
```

Runs the app in simulate mode with Playwright (no camera, no SDK session), ticks two red flags, presses stray Space and Enter keys, and checks the alert rule and the summary still show both flags. CI doesn't launch Electron, so this one runs locally.

### What I tested

Real webcam sessions worked end to end: calibration, call mode, the summary and the privacy preview (Hide my camera image on, no camera pixels sent to the window). This webcam didn't capture a post-exercise pulse rise big enough to fire an alert, so the alert screenshot uses simulated values.

</details>

## 🙏 Credits

- [**Presage SmartSpectra SDK**](https://github.com/Presage-Security/SmartSpectra) for camera-based pulse and breathing measurement. The SDK is a separate dependency under its own license and notices, which this project does not modify.
- The SmartSpectra [`electron-quickstart`](https://github.com/Presage-Security/SmartSpectra/tree/main/nodejs/samples/electron-quickstart) sample was used as a reference for the Electron wiring (permission handling, navigation lock-down). No code was copied from it.
- [Inter](https://rsms.me/inter/) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) fonts, bundled locally through Fontsource (SIL Open Font License).

## 📄 License

[MIT](LICENSE) © wkalidev. Covers the Stay Safe Pulse code only.

<p align="center"><sub>Built with care by <code>{wk}</code> for the DEV Presage SmartSpectra challenge.</sub></p>
