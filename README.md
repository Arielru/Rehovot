# Sandler Sales Coach — MVP

Record a sales conversation in the browser, transcribe it live, and get AI coaching feedback based on the **Sandler selling methodology** — scores for each Sandler stage (Bonding & Rapport, Up-Front Contract, Pain, Budget, Decision, Fulfillment, Post-Sell), strengths, improvements with alternative wording, and key moments from the call.

## How it works

```
Microphone ──► Browser Web Speech API (live transcription, uses Google's speech
               service in Chrome — no API key needed)
                        │
                        ▼ transcript
               Node/Express backend ──► Claude API (Sandler coaching prompt,
                                        structured JSON feedback)
                        │
                        ▼
               Feedback rendered in the UI
```

Audio is also recorded locally (MediaRecorder) so you can play the call back. The audio never leaves the browser in this MVP — only the transcript is sent to the server.

## Requirements

- Node.js 18+
- **Google Chrome** (or Edge) — live transcription uses the Web Speech API, which is not available in Firefox/Safari. In other browsers you can still paste a transcript manually.
- An Anthropic API key ([console.anthropic.com](https://console.anthropic.com))

## Setup

```bash
npm install
cp .env.example .env      # then put your ANTHROPIC_API_KEY in .env
npm start
```

Open http://localhost:3000 in Chrome.

## Usage

1. Pick a language (English or Hebrew).
2. Click **Start recording** and hold the sales conversation (or play a recording of one near the mic).
3. Click **Stop recording** — review/edit the transcript if needed. You can also just paste a transcript.
4. Click **Get Sandler feedback**.

## Notes & roadmap

- **MVP scope**: listen only — no talking back, feedback shown in the UI after the call.
- Speech recognition in Chrome requires an internet connection (audio is processed by Google's speech service) and works only on `localhost` or HTTPS.
- The Web Speech API doesn't do speaker diarization — the transcript is one stream. The model still infers who's who from context; for better results, a future version can upload the recorded audio to a server-side STT with diarization (e.g., Google Cloud Speech-to-Text).
- **Future direction**: run as a phone hotline — telephony provider (e.g., Twilio) streams call audio to server-side STT, same feedback pipeline, results delivered to a dashboard.
