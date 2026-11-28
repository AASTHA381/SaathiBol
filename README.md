# Saathi Bol (साथी बोल)

Voice-first assistant prototype for ASHA workers. She speaks Hindi (with English words mixed in) at the patient's door; the screen only confirms what was heard. A supervisor (ANM) sees the saved cases on a simple dashboard, sorted by urgency.

**Demo only, not medical advice.** Triage is a fixed rule table, with no AI diagnosis.

## Run with Docker (one command)

```bash
docker compose up --build
```

- **ASHA Voice App:** `http://localhost:3000/` (strictly voice-first Visit & Ask tabs — no doctor dashboard)
- **Doctor & ANM Surveillance Portal (separate URL with login):** `http://localhost:3000/portal`
  - Demo Doctor login: `doctor` / `phc123` (*Dr. A. Verma · PHC Medical Officer, Biswan, Sitapur, UP*)
  - Demo ANM login: `anm` / `saathi123` (*Kavita Devi · ANM Supervisor, Sitapur Block, UP*)

Runs a single Node 22 container serving both apps and the built-in SQLite multi-device sync API (`/api/auth/login`, `/api/health`, `/api/sync-record`, `/api/records`, `/api/outbreak-radar`, `/api/photo-queue`, `/api/photo-review`, `/api/vaccines`, `/api/ask`) with a persistent Docker volume (`saathibol_data:/data`). No secret keys or `.env` file are needed (see `.env.example`). Use `localhost` (or HTTPS) so the browser allows the microphone.

## Run without Docker

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # extraction, triage rules and dialogue flow
npm run build      # production build (registers an offline service worker)
```

- **Real voice** needs Chrome on Android or desktop (Web Speech API; Hindi is `hi-IN`). Microphone access needs `https://` or `localhost`. Chrome's speech recognition sends audio to Google's servers, so it does not work offline; the app then falls back to the icon picker.
- **No microphone?** Use the *Demo mode* panel: three sample patients plus a "noisy room" test. They run through the same extraction, dialogue and triage code as a real session. Browsers without speech recognition switch to demo automatically.
- Open `#/anm` (or the ANM tab) for the supervisor dashboard. First launch seeds three sample cases.

## Voice flow

1. Tap the mic (or hold it, in *Hold to talk* mode). Saathi says "Namaste. Mareez ke baare mein bataiye."
2. She speaks freely; the patient card fills live from interim speech.
3. Saathi reads back ("Sunita Devi, 28 saal, teen din se bukhaar aur pet dard, garbhvati. Sahi hai?") and she says *haan* / *nahi* (or taps the big Yes / No).
4. Up to 4 one-at-a-time follow-ups ("Khoon aa raha hai?", "Bukhaar kitna hai?").
5. Triage is spoken in plain Hindi, a colour card is shown, and the case is saved and added to the dashboard.

| Situation | Behaviour |
|---|---|
| Low confidence / noisy room | "Awaaz saaf nahi aayi, phir se boliye." Two retries, then the large icon picker |
| 6 s of silence | "Boliye, main sun raha hoon." |
| One doubtful field (name, age, duration) | Read back alone for a yes/no instead of guessing |
| Bhojpuri / Maithili words | `tap` → fever, `pet dukhata hai` → stomach pain, `khun`, `hanfna`, … (see `src/lib/symptoms.js`) |
| "English" / "Hindi" | Switches reply language and repeats the current question |
| Offline | Rules, extraction and saved cases keep working; cases sync when back online |
| Private mode | Nothing is spoken until headphones are detected or confirmed; names are masked on screen |

Privacy: a recording indicator is shown whenever the mic is open, audio is only level-metered and never recorded, and only the text of the visit is stored (in `localStorage`).

## ANM extras

- **Outbreak radar** (dashboard): flags 3+ similar cases (diarrhoea/vomiting, fever, cough/breathing) from one village within 72 hours as an *ALERT*, and 2 as *Watch*. The village is picked up from speech ("Rampur gaon", "रामपुर गांव"), asked as a last follow-up if unknown, or tapped in the icon picker. Cases without a village are counted but not placed. Village names are matched as spoken, so "Rampur" and "रामपुर" are different villages. Demo cases are re-created fresh with *Add demo cases*, which keeps them inside the 72-hour window.
- **Returning-patient lookup** (visit screen): as soon as a spoken name matches a saved visit (same village when both are known), a card shows the last triage level, age, village, symptoms and pregnancy status. It is a reminder only; today's condition is still asked.
- **Ask a health question** (Ask tab): by voice or one tap. It answers from an on-device knowledge base (ORS, child diarrhoea and fever, fast breathing counts, pregnancy and newborn danger signs, anaemia, vaccination, hygiene) in Hindi or English, speaks the answer, and works offline with no key. If `VITE_QA_API_URL` is set (see `.env.example`) ordinary questions try the cloud first and fall back to the on-device answer; sensitive questions never leave the phone. Unknown questions get an honest "no ready answer", never a guess.
- **Stigma-safe records and questions:** HIV/STI, TB, mental health, family planning, menstrual and violence terms are spotted and replaced with ••• *before* anything is read back, extracted, shown or stored (`src/lib/sensitive.js`). The visit only carries a neutral "private matter" flag; the app does not probe further around it, the dashboard always masks that name and shows no transcript, and the picker has a 🔒 "private matter" button. Follow-up questions use neutral wording and can be answered by tapping Yes/No.

## If you cannot hear Saathi

Every fixed sentence (greeting, questions, results, Ask answers: 86 in Hindi and English) is a **pre-recorded MP3 clip** in `public/audio/`, played through a normal audio element. It needs no Hindi voice and no working speech synthesis, and it is cached for offline use. Only patient-specific read-backs (name, age, symptoms) use the browser's speech synthesis.

- Press **🔊 Test voice** on the Visit tab. It plays the greeting and shows the synthesis voice in use.
- No Hindi synthesis voice: read-backs fall back to Roman Hindi in an English voice, and a notice says so.
- If nothing plays (silent switch, volume, muted tab), a warning with a Test button appears. Browsers only allow sound after a tap, so Saathi unlocks audio on every tap.
- Change a sentence in `src/lib/phrases.js` or `src/lib/knowledge.js`, then run `node scripts/generate-audio.mjs` on a Mac (uses `say` and `ffmpeg`) to refresh the clips. A test fails if any fixed sentence lacks a clip.
- *Private mode* deliberately stays silent until headphones are confirmed. The text is always on screen.

## Triage rules (demo)

| Rule | Result |
|---|---|
| Pregnant + fever, abdominal pain or bleeding | **Urgent** |
| Child under 5 + fever for 3+ days, or trouble breathing | **Urgent** |
| Fever for 3+ days (age 5 and over) | **PHC visit** |
| Anything else | **Home care** |

The brief says "adult" for the third rule; it is applied from age 5 up so an older child with a long fever is not sent to home care. Change `src/lib/triage.js` to restrict it.

## Code map

```
src/lib/engine.js      pure dialogue state machine: step(session, utterance) -> say / expect / result
src/lib/extract.js     Hindi / Hinglish / Devanagari parsing: name, age, symptoms, duration, pregnancy
src/lib/triage.js      the rule table
src/lib/phrases.js     every spoken sentence in Hindi (Devanagari + Roman) and English, all under 15 words
src/lib/knowledge.js   offline health Q&A;  src/lib/sensitive.js stigma-safe redaction
src/lib/radar.js       outbreak clustering;  src/lib/patients.js returning-patient lookup;  src/lib/cloudQa.js optional cloud Q&A
src/lib/storage.js     localStorage cases and offline queue;  src/lib/sync.js is the (stub) upload
src/speech/            swappable speech-to-text adapters, TTS, mic level meter
src/hooks/useSaathi.js speak -> listen -> step loop, silence timer, hold-to-talk, retries
```

### Swapping the speech-to-text engine

`src/speech/index.js` is the only place an engine is chosen. An adapter implements `start({ lang, onSpeechStart, onInterim, onResult, onEnd, onError, onLevel? })`, `stop()` and `abort()` and calls exactly one of `onResult` / `onEnd` / `onError` per `start()` (full contract at the top of `WebSpeechAdapter.js`). A Whisper, Google Cloud or Bhashini adapter drops in without touching the dialogue engine.

## Known limits of the prototype

- The Web Speech API has no true mid-sentence language switching. Recognition runs as `hi-IN`, which handles English words (written in Devanagari, e.g. "फीवर"); the lexicon accepts both scripts. After two failed attempts the other locale is tried once.
- Hindi text-to-speech needs a Hindi voice on the device; if none is found a notice says so and the text on screen is the fallback.
- `sync.js` simulates the upload; there is no backend. Dialect coverage is a starter list, not clinical vocabulary.
