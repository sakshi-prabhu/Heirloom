# Heirloom

**Your family's recipes, in the voices that taught them.**

Heirloom keeps a family's recipes the way they were really taught: Dadi cooking on video, saying "ek katori" and "jab ghee chhodne lage, tab samjho ban gaya". The family checks what the AI wrote down, and later anyone can cook along hands-free or ask Dadi a question and hear the answer in her voice, grounded only in what she actually recorded.

It's built for every generation: big text and tap targets, Hindi and Hinglish, voice first, and an installable app that works offline.

> **Status:** the frontend is complete and runs on its own with mock data. Camera, microphone and speech use real browser features. The AWS backend (transcription, recipe extraction, voice) comes next; the app is already wired to swap it in (see [Backend](#backend)).

## Try it

```bash
npm install
npm run dev          # http://localhost:5173
```

Sign in with one tap from **Try the demo**:

| Who | Role | Can |
|---|---|---|
| Riya | Admin | everything: invites, voice consent, measures, recipes |
| Arjun | Contributor | add, check and approve recipes, measures |
| Papa | Listener | cook, talk and add notes |

Or type any 10-digit mobile number and any 6-digit code. **Family → Reset demo data** brings the sample kitchen back.

Other scripts:

```bash
npm run build        # type-check + production build (with the service worker)
npm run preview      # serve the build at http://localhost:4173 (test the installable app here)
npm run lint
```

The camera, microphone and speech features need `https://` or `localhost`.

## What's inside

- **Capture.** Film or record an elder cooking (real camera and mic, pause/continue, play back), or type a recipe from an old notebook. The recording stays attached to the draft.
- **Family review.** Nothing reaches an elder's memory until someone in the family checks it. Lines the AI wasn't sure about must be fixed or confirmed before approving.
- **Cook along.** One step at a time in huge text, screen kept awake. Say **"aage"**, **"peeche"**, **"dobara"** or **"saamaan"** (next, back, repeat, ingredients). After cooking, add your own touch, saved under your name and never mixed into the original.
- **Talk.** Ask an elder a question by voice. Answers follow an honest ladder: from their recipe / partly known / not in their memory (offer to look it up, read by a separate narrator) / back to the kitchen.
- **Kitchen measures.** "Ek katori" means *your* katori: photograph it and measure it once (the 1-litre bottle trick works in any kitchen), and every recipe shows ml and cups.
- **Voice consent.** No voice is made until the elder says yes, in their own words, on a recording. Remembrance mode lets an admin confirm for an elder who has passed away. It can be switched off at any time.
- **Family and roles.** Phone sign-in, invites by WhatsApp or link, and admin / contributor / listener roles.
- **Installable app.** Works offline (saved recipes and cooking mode), installs on Android and iPhone.

## Tech

React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, lucide icons, vite-plugin-pwa (Workbox).
Browser APIs: MediaRecorder, Web Speech (speech-to-text and read-aloud), Wake Lock, IndexedDB, Web Share.

```
src/
  api/          the contract with the backend (types.ts), the on-device mock (mock.ts), the switch (index.ts)
  data/         sample data and types (mock.ts), local store/cache (store.ts), roles (roles.ts)
  lib/          recorder, speech, unit conversion, media storage, image shrinking
  components/   shared UI: shell, guards, media players, ingredients, notes…
  pages/        one file per screen
```

## Backend

Pages read data through store hooks and make every change through `api` (`src/api`). Today that is `mockApi`, which keeps everything on the device. The planned AWS backend implements the same `HeirloomApi` interface:

| App call | AWS |
|---|---|
| sign-in, family, roles | Cognito (phone OTP, one group per family) |
| recipes, notes, people, measures, consent | API Gateway → Lambda → DynamoDB |
| `uploadMedia` / `getMedia` | S3 presigned URLs |
| `processRecording` | Step Functions: Transcribe → Bedrock extraction → key frames |
| `ask`, `lookUp` | WebSocket → Bedrock persona agent over S3 Vectors → cloned voice on SageMaker |

When it's ready, add `src/api/http.ts` and point `src/api/index.ts` at it.
