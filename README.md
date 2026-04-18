# Phonics Star 🌟

A fun, voice-driven phonics app for toddlers built with React + Vite.

## How It Works

1. The app shows a word and its emoji
2. It speaks each sound chunk (e.g. "ca" then "t" for "cat")
3. The toddler repeats the sound — the app listens automatically
4. After all chunks are heard, the full word is revealed
5. Celebrate! Then move to the next word

## Features

- 🎙️ Auto-listen after each spoken prompt (no buttons to tap)
- 🔊 Text-to-speech with Web Speech API
- 🌈 Animated listening indicator
- 📱 Mobile-friendly PWA

## Live App

[phonics-star-toddler.surge.sh](https://phonics-star-toddler.surge.sh)

## Tech Stack

- React 18
- Vite 5
- Web Speech API (SpeechSynthesis + SpeechRecognition)
- Deployed via Surge

## Getting Started

```bash
npm install
npm run dev
```

## Build & Deploy

```bash
npm run build
npx surge dist --domain phonics-star-toddler.surge.sh
```
