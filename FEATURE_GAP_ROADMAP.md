# Saathi Bol vs. Swasthya Sahayak AI — Feature Gap & End-to-End Roadmap

This document compares our current **Saathi Bol** prototype (`/Users/aasthasaini/SaathiBol`) against **`adarshX/swasthya-sahayak-ai-microsoft`** and lays out an end-to-end build plan for every missing feature.

> **Core rule for every feature we add:** Saathi Bol is **voice-first**. The ASHA worker is standing at a doorway holding a register and **may not be able to read or type**. Every new feature must work by voice (spoken Hindi prompts + pre-recorded/stitched audio clips, under 15 words per sentence), work **offline**, and start via `docker compose up --build` with **zero secret keys**.

---

## 1. Side-by-Side Feature Comparison

| Area | Swasthya Sahayak AI (Reference) | Saathi Bol (Current) | Status / Gap |
|---|---|---|---|
| **Platform & Setup** | Android Kotlin app + Python FastAPI backend + Azure Bicep | Mobile-first React PWA + Nginx Docker (`localhost:3000`), zero keys | Saathi Bol is easier to run & demo in one command |
| **Voice-First Intake** | On-device Android STT filling a registration form | Conversational voice loop, live patient card, stitched MP3 read-backs, 6s silence prompt, noise meter + 2-retry icon fallback, Hold-to-Talk | **Saathi Bol is stronger** on voice UX & Hinglish/Bhojpuri |
| **Symptom Coverage** | 23 symptoms across 7 categories | 12 symptoms (`src/lib/symptoms.js`) | **Missing 11 symptoms** (rash, jaundice/yellow eyes, swelling/edema, pale palms, chest indrawing, weight loss, painful urination, night sweats, convulsions/fits, unable to drink, reduced fetal movement) |
| **Triage / Protocol Engine** | 11 WHO-IMNCI YAML protocols compiled to JSON with weighted confidence % and source traceability | 4-rule demo table (`src/lib/triage.js`) | **Missing** multi-protocol rules (diarrhea dehydration, pneumonia, malaria, anemia, malnutrition, newborn danger, UTI) + confidence/source trace |
| **Vaccination Tracker** | India NIS 2024 schedule (24 vaccines, birth–5 yrs): Done / Due / Overdue / Not-Yet | Only a short Q&A tip | **Missing completely** |
| **Returning Patient & Households** | Room SQLite: `Household`, `Patient`, `VisitRecord`, `TriageResult`; shows last triage, pregnancy, overdue vaccines, village | `localStorage` visits + `ReturningCard` (last triage, age, village, pregnancy, symptoms) | **Missing** household grouping, full visit history timeline, and overdue-vaccine alert on return |
| **AI Knowledge Q&A** | FastAPI TF-IDF RAG over 15 NHM/WHO docs (132 chunks) + cloud LLM chain (MedGemma → Groq → Azure → OpenAI → Gemini) | Offline **Ask** tab (`src/pages/Ask.jsx`) with 11 topics + MP3 voice answers + optional `VITE_QA_API_URL` hook | **Missing** client-side TF-IDF search over richer NHM/WHO corpus + optional multi-provider cloud adapter |
| **Stigma-Safe / Private Mode** | Patient-facing safe screen hiding clinical labels | Auto-redacts sensitive words (HIV/STI, TB, mental health, family planning, periods, violence) before read-back/storage, stops probing, masks ANM names, Headphones-only mode | **Saathi Bol is stronger** on redaction; **missing** a 1-tap "Neutral / Family-nearby Screen" shield |
| **Photo Capture & Doctor Review** | CameraX photo capture (rashes, pallor, swelling, jaundice) + offline queue + dashboard `/photo-review-queue` + doctor diagnosis | None | **Missing completely** |
| **ANM Supervisor Dashboard** | Outbreak radar (72h village clustering), Leaflet.js map, trend summary, photo queue, visit review | Urgency-sorted list, Urgent/PHC/Home tiles, 72h Outbreak Radar (Alert 3+, Watch 2), sync status, confidential masking | **Missing** village cluster map, trend summary card, filters/search, photo review queue, and register/CSV export |
| **Multi-Device Sync & Backend** | FastAPI `/sync-record` & `/records` (shared between phone and dashboard) | `localStorage` only + simulated `src/lib/sync.js` | **Missing** real backend API so ASHA's phone syncs to ANM's separate device |
| **Languages** | 4 full languages (Hindi, Kannada, Telugu, English) | Hindi (Devanagari + Roman) + English + Bhojpuri/Maithili variants | **Missing** additional regional languages (if needed beyond Hindi belt) |

---

## 2. End-to-End Implementation Roadmap

Follow these phases in order. Each phase leaves the app working, tested (`npm test`), and runnable via `docker compose up --build` with zero secret keys.

---

### Phase 1 — High-Impact Field Features (Voice-First, 100% Offline)

#### 1.1 India NIS 2024 Vaccination Tracker (Voice-First)
*Why:* High impact for ASHAs and ANMs; directly connects to under-5 visits and returning patients.

- **Data & Logic (`src/lib/vaccines.js`):**
  - Encode the India NIS 2024 schedule (birth, 6w, 10w, 14w, 9m, 16–24m, 5y — BCG, OPV, HepB, Pentavalent, Rotavirus, PCV, fIPV, MR, JE, Vitamin A, DPT).
  - Pure function `evaluateVaccines(ageMonths, administeredIds)` returning `{ done, due, overdue, upcoming }`.
  - Store administered vaccine IDs per patient in `localStorage` (`src/lib/storage.js`).
- **Voice-First UX:**
  - When a child under 5 is registered (or matched on `ReturningCard`), automatically calculate due/overdue vaccines and speak a short Hindi prompt: *"इनका पेंटावेलेंट टीका बाकी है।"* (with pre-recorded MP3 clips for vaccine names).
  - Add a **टीका / Vaccines** section inside the child's card and on a dedicated `Vaccines` drawer/tab where the ASHA can tap once (or say *"BCG लग गया"*) to mark a dose done.
  - Show overdue vaccine count on the ANM dashboard card.
- **Audio & Tests:**
  - Add vaccine phrases to `scripts/generate-audio.mjs` and regenerate MP3 clips.
  - Unit tests in `tests/vaccines.test.js` covering newborn (0m), 3-month, 10-month, and 2-year schedules.

#### 1.2 Expanded Symptom Lexicon & WHO-IMNCI Protocol Engine
*Why:* Moves triage beyond 4 basic rules while keeping it transparent, rule-based, offline, and "Demo only, not medical advice".

- **Expand `src/lib/symptoms.js` (12 → 23 symptoms):**
  - Add Hindi, Roman Hindi, English, and Bhojpuri/Maithili patterns for: `rash` (दाने), `jaundice` (पीलिया / पीली आँखें), `swelling` (सूजन), `pallor` (पीलापन / खून की कमी), `chest_indrawing` (पसली धँसना), `fits` (दौरे / झटके), `lethargy` (बहुत सुस्त / बेहोशी), `unable_to_drink` (पी नहीं पा रहा), `painful_urination` (पेशाब में जलन), `night_sweats` (रात में पसीना), `chills` (कंपकंपी / ठंड लगना).
- **Protocol Engine (`src/lib/protocols.js` + `src/lib/triage.js`):**
  - Structure protocols cleanly (JSON/JS modules inspired by WHO-IMNCI): Pregnancy Danger, Child Danger Signs, Childhood Pneumonia, Childhood Diarrhoea/Dehydration, Malaria/Fever, Severe Anaemia, Newborn Danger, TB Screening (stigma-safe), UTI.
  - Keep existing 4 core rules guaranteed (so all existing tests keep passing), and add protocol name, matched danger signs, confidence band, and source citation (e.g. *NHM ASHA Module / WHO-IMNCI*) to the triage result.
  - Every spoken triage line stays **under 15 words in plain Hindi** with pre-recorded MP3 clips.
- **Tests:**
  - Add protocol test cases in `tests/protocols.test.js` (e.g., child + chest indrawing → Urgent; fever + chills + 3 days → PHC malaria check; pregnant + swelling/fits → Urgent).

#### 1.3 Photo Capture & ANM Photo Review Queue
*Why:* Visual symptoms (rashes, pale palms, jaundice, swelling) are hard to describe by voice alone.

- **Capture (`src/components/PhotoCapture.jsx`):**
  - Optional camera button on the Visit screen (`<input type="file" accept="image/*" capture="environment">`), triggered by tap or voice (*"फोटो खींचना है"*).
  - Resize/compress client-side on a `<canvas>` (max 640px, JPEG 0.7) so it fits cleanly in `IndexedDB` (or `localStorage` for small demos) and works offline.
  - Never capture or store photos for `private: true` (stigma-safe) visits unless explicitly confirmed, and never store audio.
- **ANM Review (`src/pages/Dashboard.jsx`):**
  - Add a **Photo Review Queue** section on the ANM dashboard showing pending photos (plus 2–3 seeded sample illustrations so it works without a camera in demo mode).
  - Let the ANM/doctor tap a quick status tag (e.g. *Needs PHC*, *Follow up*, *Reviewed*) and save a short note.
- **Tests:**
  - Test photo attachment, offline persistence, and review status update.

---

### Phase 2 — Deeper ANM Dashboard, Household Records & Smarter Offline Q&A

#### 2.1 Household Grouping & Patient Timeline
- **Model (`src/lib/patients.js` + `src/lib/storage.js`):**
  - Add optional `householdId` / family head name so visits for a mother and her children group together.
  - Clicking a patient on `ReturningCard` or the ANM dashboard opens their **full visit timeline** (past dates, symptoms, triage outcomes, vaccines).

#### 2.2 ANM Dashboard Enhancements
- **Village Cluster Map (`src/components/VillageMap.jsx`):**
  - Add a lightweight offline-safe SVG village cluster map (or optional Leaflet map when online, falling back to SVG offline) plotting villages with color-coded pins (Red = Outbreak Alert / Urgent, Amber = Watch / PHC, Green = Normal).
- **Trend Summary Card:**
  - Auto-generated summary at the top of the ANM dashboard (e.g. *"Last 72h: 3 diarrhoea cases in Rampur (1 child <5), 1 urgent pregnancy case"*). Works offline via rules; optionally enhanced by cloud AI if a key is set.
- **Filters & Register Export:**
  - Filter cases by urgency (`All / Urgent / PHC / Home`), village, or sync status.
  - One-click **Export CSV** so the ANM can copy/print into her monthly register.

#### 2.3 Client-Side TF-IDF Knowledge Search (`src/lib/knowledge.js`)
- Expand from 11 short entries to all 15 NHM/WHO topics (adding malaria, malnutrition, pneumonia, TB, UTI, lymphatic filariasis, vaginal discharge/stigma-safe, family planning).
- Add lightweight JS TF-IDF / token-overlap scoring so free-form Hinglish voice questions match accurately without needing Python or `scikit-learn`.
- Keep every answer short, spoken aloud (MP3 clips for core answers), offline-first, and clearly marked *"Demo only, not medical advice"*.

#### 2.4 Stigma-Safe "Family Nearby" Screen Shield
- Add a 1-tap **👁️ Hide Screen / सुरक्षित स्क्रीन** button on the Visit screen that replaces sensitive labels on screen with a neutral health-tips view while keeping audio on headphones only.

---

### Phase 3 — Real Multi-Device Sync (Optional Backend in Docker)

*Why:* Right now, `localStorage` only persists on one browser. To let an ASHA on her phone sync live to an ANM on a laptop, add a tiny zero-key backend to `docker-compose.yml`.

- **Tiny Backend (`server/index.js` — Node + SQLite, zero external keys):**
  - `GET /api/health` — status + record count
  - `POST /api/sync-record` — save visit(s) + optional compressed photo
  - `GET /api/records` — list all synced cases for the ANM dashboard
  - `GET /api/outbreak-radar` — server-side 72h village clustering across all ASHAs
  - `GET /api/photo-queue` & `POST /api/photo-review` — doctor/ANM photo review
  - `POST /api/ask` — optional proxy to Gemini / Azure OpenAI / Groq *only if* env vars are set; otherwise returns `{ keyNotSet: true }` so the frontend seamlessly uses the on-device knowledge base.
- **Docker (`docker-compose.yml`):**
  - Serve both the built React app and `/api/*` on **port 3000** via one `docker compose up --build` command, with a local SQLite volume and **no required `.env` or secret keys**.
  - Update `src/lib/sync.js` to POST to `/api/sync-record` when online and queue in `localStorage` when offline.

---

## 3. Recommended Priority Order

If time is tight before the **30 Nov** deadline (Round 2) vs the **Finale**:

1. **Before 30 Nov (Round 2 — already submission-ready!):**
   - Optional quick wins if you want to strengthen Round 2: **1.1 Vaccination Tracker** + **2.2 ANM Trend Summary & Village Filter**.
   - Re-run `npm test`, `npm run build`, and `docker compose up --build` from a clean clone before submitting.
2. **For the Finale (Full Version):**
   - Complete **1.2 Expanded 23-symptom WHO-IMNCI protocols**, **1.3 Photo Capture & Review Queue**, **2.1 Households**, **2.2 Village Map & CSV Export**, **2.3 Expanded TF-IDF Offline Q&A**, and **Phase 3 Real Multi-Device Sync**.

---

## 4. Verification Checklist (Run After Every Phase)

- [ ] **Voice-first check:** Complete a full visit with eyes closed — every greeting, read-back, question, and triage result is spoken aloud in clear Hindi (never says *"screen pe dekhiye"*).
- [ ] **Offline check:** Turn off network in DevTools → Visit (icon picker), Triage, Vaccines, Ask tab, and ANM Dashboard all still work; cases queue and sync when back online.
- [ ] **Stigma-safe check:** Say *"HIV"* or *"TB"* or *"depression"* → redacted to `•••` everywhere, never read back, name masked on ANM dashboard.
- [ ] **Zero-key Docker check:** Fresh clone → `docker compose up --build` (no `.env`) → `http://localhost:3000` loads Saathi Bol cleanly.
- [ ] **Automated tests:** `npm test` passes 100%, `npm run lint` has 0 errors, `npm run build` succeeds.
