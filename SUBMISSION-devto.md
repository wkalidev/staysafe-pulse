---
title: "Stay Safe Pulse: your pulse knows a scam call before you do"
published: false
tags: presagechallenge, devchallenge, electron, privacy
canonical_url: ""
cover_image: https://raw.githubusercontent.com/wkalidev/staysafe-pulse/main/docs/banner.png
ai_assisted: true
---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09).*

## What I Built

Scam calls don't win with good arguments. They win with pressure.

"Your account gets frozen in ten minutes." "Just read me the code we sent you." By the time you hear that, your heart is already going faster, and that's the exact moment people hand over a one-time code or move money.

So I built **Stay Safe Pulse**, a small desktop app you keep open during a call that feels off. With your OK, it uses the Presage SmartSpectra SDK to read **your own** pulse and breathing from your webcam. It learns what calm looks like for you in about 45 seconds. If your pulse then stays well above that for a while, it steps in with one short message:

> **Your pulse just jumped.** That's exactly what pressure calls are built to do.
> Don't read out any code. Don't move any money. Hang up and call the number on the back of your card.

Then a slow breathing circle helps you settle before you decide.

It doesn't diagnose anything. It doesn't watch anyone else. It just notices a change in the person who said yes, and says so. **Not a medical device.**

## Demo

{% embed https://www.youtube.com/watch?v=5RhAiOIG0wQ %}

| Consent | Calibration |
| :---: | :---: |
| ![Consent screen](https://raw.githubusercontent.com/wkalidev/staysafe-pulse/main/docs/screenshots/consent.png) | ![Calibration](https://raw.githubusercontent.com/wkalidev/staysafe-pulse/main/docs/screenshots/calibration-v2.png) |
| **Call mode** | **Alert (simulate mode)** |
| ![Call mode](https://raw.githubusercontent.com/wkalidev/staysafe-pulse/main/docs/screenshots/call-v2.png) | ![Alert](https://raw.githubusercontent.com/wkalidev/staysafe-pulse/main/docs/screenshots/alert.png) |

The first three are from real webcam sessions. The self-view is just a dashed outline; more on that below.

## Code

{% github wkalidev/staysafe-pulse %}

Electron, TypeScript, Vite and plain CSS. MIT licensed. I built it in about a day with Claude Code.

## How It Responds to Human Signals

The SDK runs in Electron's main process. Here's what the app does with each signal:

- **Pulse rate.** The number on screen is the median of the last 5 steady readings, so one odd reading can't move it or set anything off. It shows the gap to your calm level, like "+18 bpm vs your calm baseline". If readings pause for a few seconds, the last value stays on screen, dimmed, with "updating…". It never goes blank mid-call.
- **Breathing rate.** Same idea, shown as a percentage over your calm level.
- **Confidence.** Only readings the SDK marks stable count. Shaky frames are ignored.
- **Validation codes.** Turned into friendly tips, like "It's a bit dark. Turn on a light or face a window."

The alert rule is a small, unit-tested TypeScript module:

- **Calm baseline:** the median over 45 seconds of sitting still. The first 5 seconds after the first steady reading are skipped, because early values jump around.
- **Trigger:** smoothed pulse 15 bpm over your baseline for 10 seconds (adjustable), or breathing 30% over it.
- **Your context counts:** there's a red-flag checklist (They're rushing me, They asked for a code, They want me to move money, Caller ID says it's my bank, They told me not to hang up). Tick two and alerts get 5 bpm more sensitive.
- **No flicker:** a rise only counts as over once the pulse drops a little below the line, a gap guard, and a 60-second cooldown.

One thing surprised me on a real webcam: if the SDK can't see your chest, it holds back *all* metrics, pulse included. Lots of people sit close with only their face in frame. So if no breathing reading arrives within 20 seconds, the app restarts for pulse only, says so, and carries on. That fallback fired for real in my testing.

After the call you get a short in-memory summary and an "If this was a scam" checklist.

## What I Tested

Real webcam sessions worked end to end: consent, calibration, call mode, the summary, and the privacy preview. The pulse-only fallback fired on a real session too.

What I couldn't do was trigger a real alert. I tried twice, doing jumping jacks and then starting call mode right away. The camera can't read much while you're moving, and once I sat back down my pulse settled fast. Call mode did open at +23 bpm once, but the smoothed value dropped back under the line within a few seconds, well short of the 10 seconds it needs. So the alert screenshot above comes from simulate mode. The alert logic itself is covered by unit tests that feed it spikes, short spikes, outliers, gaps and noise.

In one real session the summary missed two ticked red flags, most likely unticked by a stray key press. I fixed that and added an end-to-end test (in simulate mode) that presses stray keys and checks both flags still reach the summary.

## Prize Categories

**Best Accessibility or Wellbeing Use.**

It's built for the moment people think least clearly: on the phone, rushed, scared. Big numbers and buttons, full keyboard use, AA contrast, screen reader announcements for the alert, and a reduced-motion mode.

The wording stays plain and non-medical, and a unit test fails the build if diagnosis-sounding words ever slip into the UI.

## Consent and Data Handling

**Consent.** Every launch starts on a consent screen, before the camera opens. It says what's measured (your pulse and breathing, from your own camera, live) and what never happens (no recording, nothing saved or sent, no diagnosis, not for watching other people). The camera starts only when you press **Start camera**. **Not now** keeps it off, and a **Stop camera** button stays visible on every screen.

**Privacy preview.** "Hide my camera image" is on by default. The self-view then shows only a dashed head-and-shoulders outline with a small "camera on" light. The main process strips the pixels, so the image never reaches the window, and screen shares stay private. The SDK still measures as usual. In one real session, 1,848 preview frames reached the window with zero pixels in them.

**Storage, sharing and retention: none.**

- No video, images or vital-sign values are written to disk or sent anywhere by the app. The SDK computes the vitals on-device.
- The calm baseline and the call summary live in memory and are gone when you close the app. There's nothing to delete.
- "Copy summary" puts a short text summary on your own clipboard, only when you click it.
- The camera session is stopped when a call ends, when the window is hidden or minimized, when the computer sleeps or locks, and when the app quits.
- The API key stays in the main process and never reaches the window. The window has no camera permission at all; the SDK opens the camera natively.

**Telemetry is off by default.** A settings switch explains what turning it on would send, per Presage's docs: technical reports like SDK version, device and error codes. Never frames or vital signs.

**No AI service is used.** No LLM, no cloud AI. The SDK's optional LLM Insights feature is never called.

---

**Not a medical device.** Camera-based estimates for awareness only.

Thanks to Presage for the SmartSpectra SDK and the `electron-quickstart` sample, which I used as a reference for the Electron wiring.

wkalidev
