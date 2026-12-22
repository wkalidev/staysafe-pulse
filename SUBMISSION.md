---
title: "Stay Safe Pulse: hang up before the pressure wins"
published: false
tags: presagechallenge, devchallenge, electron, wellbeing
cover_image: https://raw.githubusercontent.com/wkalidev/staysafe-pulse/main/docs/banner.png
---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges).*

![Stay Safe Pulse banner](https://raw.githubusercontent.com/wkalidev/staysafe-pulse/main/docs/banner.png)

## What I Built

**Stay Safe Pulse** is a desktop app that sits next to you during a suspicious phone call and warns you when the call is getting to you.

Phone scams don't win with clever arguments. They win with pressure: *"your account will be frozen in 10 minutes"*, *"read me the code we just sent you"*. Your pulse goes up, your breathing speeds up, and that's exactly the moment people read out a one-time code or move money.

Stay Safe Pulse uses the Presage SmartSpectra SDK to watch **your own** pulse and breathing through your webcam, with your consent. It learns your calm baseline in 45 seconds. When your pulse stays clearly above that baseline, it interrupts you with one calm, clear message and a short breathing guide:

> **Your pulse just jumped.** That's exactly what pressure calls are built to do.
> Don't read out any code. Don't move any money. Hang up and call the number on the back of your card.

It never diagnoses anything and never watches anyone else. It's a personal nudge for the person in front of the camera.

## Demo

<!-- Paste your video link on its own line so DEV embeds it. -->
🎥 **Video:** _link coming soon_

| Consent | Calibration |
| :---: | :---: |
| ![Consent screen](https://raw.githubusercontent.com/wkalidev/staysafe-pulse/main/docs/screenshots/consent.png) | ![Calibration](https://raw.githubusercontent.com/wkalidev/staysafe-pulse/main/docs/screenshots/calibration-v2.png) |
| **Call mode** | **Pressure alert** |
| ![Call mode](https://raw.githubusercontent.com/wkalidev/staysafe-pulse/main/docs/screenshots/call-v2.png) | ![Alert](https://raw.githubusercontent.com/wkalidev/staysafe-pulse/main/docs/screenshots/alert.png) |

## Code

{% github wkalidev/staysafe-pulse %}

Electron 45 + TypeScript, Vite, plain CSS. MIT licensed.

## How It Responds to Human Signals

| Signal (from SmartSpectra) | What the app does |
| --- | --- |
| **Pulse rate** (`cardio.pulseRate`) | Smoothed as the median of the last 5 steady readings, so one odd reading never moves it. Shown live with a count-up animation, a trend line and the gap to your calm baseline: *"+18 bpm vs your calm baseline"*. If readings pause, the last value stays, dimmed, marked *updating…*. |
| **Breathing rate** (`breathing.rate`) | Same treatment, as a percentage over baseline. |
| **HRV** (`cardio.hrv`, RMSSD) | Shown as a small context number only once the SDK sends one. Never used to alert. |
| **Confidence / stable** | Only samples the SDK marks stable count. Everything else is ignored, so a bad frame can't trigger an alert. |
| **Validation status** | Turned into friendly tips: *"It's a bit dark. Turn on a light or face a window."*, *"Try to keep your head still for a moment."* |
| **Errors** | Plain-language banner, with a retry button when the SDK says the error is retryable. |

**The alert logic** lives in a small, pure, fully unit-tested TypeScript module:

- **Baseline:** median pulse and breathing rate over 45 s of calm, ignoring low-confidence samples. If breathing can't be read (fewer than 2 steady readings, or the chest is out of view), it calibrates on pulse only and says so.
- **Trigger:** smoothed pulse ≥ baseline **+15 bpm** (adjustable 10 to 25) for **10 s**, or breathing ≥ **+30%** for **10 s**.
- **Your context counts:** a red-flag checklist (*They're rushing me*, *They asked for a code*, *They want me to move money*, *Caller ID says it's my bank*, *They told me not to hang up*). Two or more ticks lower the pulse threshold by 5 bpm.
- **No flicker:** hysteresis, a gap guard, and a 60 s cooldown.

**The response is designed to calm you down, not scare you:** a full-width message with three short instructions, a **4-4-6 paced-breathing circle** (in 4 s, hold 4 s, out 6 s, three times), and your live pulse coming back down. Two big buttons: *I hung up* and *False alarm, keep going*. After the call you get a short in-memory summary and an *If this was a scam* checklist.

## What I Tested

Real webcam sessions worked end to end: calibration, call mode, the summary and the privacy preview (Hide my camera image on, no camera pixels sent to the window). This webcam didn't capture a post-exercise pulse rise big enough to fire an alert, so the alert screenshot uses simulated values.

## Prize Categories

**Best Accessibility or Wellbeing Use.**

- Built for the moment people need help most: under pressure, on the phone, not thinking straight.
- Big numbers and big targets you can read at a glance during a call. Full keyboard navigation with visible focus, AA contrast, screen-reader announcements for the alert (`aria-live`, `alertdialog`).
- Respects *reduced motion*: no count-ups or draw-ins, and the breathing circle becomes a simple countdown.
- Plain, short, non-medical wording, enforced by a test that fails the build on diagnosis-sounding words.

It also fits a **security** context: it targets the human side of social engineering (one-time code theft, authorized push payment fraud) that no spam filter can catch.

## Consent and Data Handling

**How camera consent is obtained.** Every launch starts on a consent screen, before the camera is ever opened. It explains in plain words what is measured (your pulse and breathing rate, from your own camera, in real time) and what never happens (no recording, no video or images saved or sent, no vital signs sent anywhere, no medical diagnosis, not for monitoring other people). The camera opens only after the user presses **Start camera**. **Not now** keeps it off. A **Stop camera** button stays visible on every screen afterwards.

**Storage, sharing and retention: none.**
- No video, images or vital-sign values are written to disk or sent anywhere by the app. The SDK computes the vitals on-device.
- The calm baseline and the call summary live in memory only and disappear when the app closes. There is **nothing to delete**, because nothing is saved.
- The optional *Copy summary* button puts a short plain-text summary on the user's own clipboard, only when they press it.
- The camera session is stopped and destroyed when a call ends, when the window is minimized or hidden, when the computer sleeps or locks, and when the app quits.
- The SmartSpectra API key is read by the Electron main process only and never reaches the window. The window itself has no camera permission: every permission request is denied, and the SDK opens the camera natively.

**SDK telemetry: off by default.** The app creates the SDK with `enableTelemetry: false`. A settings toggle (off by default) explains, based on Presage's [Telemetry & Privacy](https://github.com/Presage-Security/SmartSpectra/blob/main/docs/telemetry-and-privacy.md) doc, what turning it on would send: session summaries (SDK version, OS, device model, CPU architecture, frame-rate and timing counts, counts of lighting or motion warnings, coarse error codes) and device readiness reports, which can include free-text technical messages. Per Presage, **telemetry never includes raw frames or measured vital signs**, and because requests are authenticated, it is not anonymous. The app says so in plain words.

**No AI service is used.** No LLM, no cloud AI. The SDK's optional LLM Insights feature (`requestInsight`) is never called.

## Agent Session

<!-- Optional: link a shared agent session here, or delete this section. -->
_Optional, to be added._

---

Not a medical device. Camera-based estimates for awareness only.

Thanks to Presage for the SmartSpectra SDK and the `electron-quickstart` sample, which I used as a reference for the Electron wiring.

#presagechallenge
