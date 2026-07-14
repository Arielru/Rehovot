# Sandler Sales Coach — MVP

Record a sales conversation in the browser, transcribe it with **Google Cloud Speech-to-Text** (with speaker labels), and get AI coaching feedback based on the **Sandler selling methodology** — scores for each Sandler stage (Bonding & Rapport, Up-Front Contract, Pain, Budget, Decision, Fulfillment, Post-Sell), strengths, improvements with alternative wording, and key moments from the call.

## How it works

```
Microphone (browser, MediaRecorder)
        │  audio (webm/opus)
        ▼
Local Node/Express server
        │──► Google Cloud Speech-to-Text  (transcription + speaker diarization)
        │──► Anthropic Claude API         (Sandler coaching feedback, structured JSON)
        ▼
Feedback rendered in the UI
```

Everything runs locally — the server is only a relay to the two cloud APIs. Your API keys stay in the `.env` config file on your machine and are never exposed to the browser.

## Requirements

- Node.js 18+
- A modern browser (Chrome, Edge, Firefox — anything with microphone recording)
- A **Google Cloud** API key with the Speech-to-Text API enabled
- An **Anthropic** API key ([console.anthropic.com](https://console.anthropic.com))

## Setup

```bash
npm install
cp .env.example .env
```

Then open `.env` and fill in the two keys — the file explains exactly how to get each one:

| Key | Used for | Where to get it |
|---|---|---|
| `GOOGLE_SPEECH_API_KEY` | Transcription | [console.cloud.google.com](https://console.cloud.google.com) → enable "Cloud Speech-to-Text API" → Credentials → Create API key |
| `ANTHROPIC_API_KEY` | Sandler feedback | [console.anthropic.com](https://console.anthropic.com) → API keys |

> **Google key tips:** billing must be enabled on the project (60 min/month of transcription is free). Restrict the key to the Speech-to-Text API, but do **not** add an HTTP-referrer ("websites") restriction — the key is called from the local server, not from a browser.

Run it:

```bash
npm start
```

Open http://localhost:3000.

## Usage

1. Pick a language (English or Hebrew).
2. Click **Start recording** and hold the sales conversation (or play a recording of one near the mic).
3. Click **Stop recording** — the audio is sent to Google Cloud Speech-to-Text and the transcript appears, with `Speaker 1:` / `Speaker 2:` labels where supported. Edit it if needed, or just paste your own transcript.
4. Click **Get Sandler feedback**.

## Notes & limits

- **MVP scope**: listen only — no talking back; feedback is shown in the UI after the call.
- Recordings are limited to ~10 MB per transcription request (Google's inline-audio limit) — about **35–40 minutes** at the recording bitrate used.
- **Speaker diarization** (Speaker 1 / Speaker 2 labels) is supported for English and several other languages; where Google doesn't support it (e.g., Hebrew), the app automatically falls back to a plain transcript and Claude infers the speakers from context.
- Transcription typically takes about half the length of the recording.
- **Future direction**: run as a phone hotline — a telephony provider (e.g., Twilio) streams call audio to the same Google STT + Claude pipeline, and feedback is delivered to a dashboard. The server-side design here carries over directly.
