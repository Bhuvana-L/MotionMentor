# MotionMentor – AI Exercise Coach

A full-stack AI-powered exercise coaching platform. Users sign up, choose a
fitness goal and difficulty level, browse 70+ exercises, watch an animated
trainer demonstrate each movement, then perform it live in front of their
webcam. Real-time pose estimation (MediaPipe Pose via a Python/OpenCV service)
counts reps, detects specific form mistakes, and an LLM turns those detections
into natural spoken and text coaching — narrated by a lightweight animated
trainer using the Web Speech API.

> MotionMentor provides general fitness guidance only. It does not provide
> medical advice, diagnose injuries, or guarantee specific fitness outcomes.

---

## Table of Contents

1. [Architecture](#architecture)
2. [Project Structure](#project-structure)
3. [Tech Stack](#tech-stack)
4. [Prerequisites](#prerequisites)
5. [Setup & Running](#setup--running)
6. [Environment Variables](#environment-variables)
7. [API Reference](#api-reference)
8. [Exercise Library](#exercise-library)
9. [Scoring & Level Progression](#scoring--level-progression)
10. [Adding a New Exercise](#adding-a-new-exercise)
11. [Development Phases](#development-phases)
12. [Production Notes](#production-notes)

---

## Architecture

```
Browser (HTML / CSS / Vanilla JS — 9 pages)
   │  webcam frames (base64 JPEG) + REST calls
   ▼
Node.js + Express backend  ──────────►  MongoDB
   │  proxies frames to CV service         users, exercises, workoutsessions
   │  calls LLM API for coaching text
   ▼
Python Flask CV service (port 5001)
   pose_detector.py    → MediaPipe Pose landmark extraction
   rep_counter.py      → exercise-specific rep state machines
   form_analyzer.py    → exercise-specific mistake detection
   feedback_messages.py→ predefined coaching fallback text
```

Raw video frames only ever reach the Python CV service (in-memory, never
persisted). Only structured results — landmark data, rep counts, and error
codes — travel to the Node backend. Only error codes and severity, never
frames or biometric data, are forwarded to the LLM.

---

## Project Structure

```
MotionMentor/
├── README.md
├── backend/
│   ├── server.js                   ← Express entry point (default port 5000)
│   ├── package.json
│   ├── .env / .env.example
│   ├── config/
│   │   └── db.js                   ← Mongoose connection helper
│   ├── controllers/
│   │   ├── authController.js       ← signup, signin, me, updatePreferences, confirmLevelProgression
│   │   ├── exerciseController.js   ← list, get, goals, for-goal
│   │   ├── visionController.js     ← startSession, analyzeFrame (CV proxy + LLM), endSession
│   │   └── workoutController.js    ← createSession, getHistory, getProgress, recordSession
│   ├── middleware/
│   │   └── auth.js                 ← JWT verify middleware (requireAuth)
│   ├── models/
│   │   ├── User.js                 ← user document + per-goal progress subdoc + global stats
│   │   ├── Exercise.js             ← exercise document + level targets + virtual helpers
│   │   └── WorkoutSession.js       ← single completed session record
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── exerciseRoutes.js
│   │   ├── visionRoutes.js
│   │   └── workoutRoutes.js
│   ├── seed/
│   │   └── seedExercises.js        ← upserts 70+ exercises into MongoDB
│   └── utils/
│       ├── llm.js                  ← Anthropic API call + 14 predefined fallback messages
│       └── scoring.js              ← points formula, level thresholds, progress calculation
├── frontend/
│   ├── index.html                  ← Landing page
│   ├── login.html
│   ├── signup.html
│   ├── dashboard.html
│   ├── exercises.html
│   ├── workout.html                ← Live webcam session
│   ├── results.html                ← Post-session summary
│   ├── progress.html
│   ├── profile.html
│   ├── css/
│   │   ├── style.css
│   │   └── workout.css
│   ├── js/
│   │   ├── api.js                  ← Shared fetch helpers + auth token management
│   │   ├── auth.js
│   │   ├── dashboard.js
│   │   ├── exercises.js
│   │   ├── workout.js
│   │   ├── results.js
│   │   ├── progress.js
│   │   ├── profile.js
│   │   └── trainer.js              ← Animated trainer + Web Speech API voice coaching
│   └── images/exercises/           ← 35+ exercise demo GIFs / WebP / JPEG
└── vision/                         ← Python Flask CV service (separate process)
    ├── app.py
    ├── pose_detector.py
    ├── rep_counter.py
    ├── form_analyzer.py
    ├── feedback_messages.py
    └── requirements.txt
```

---

## Tech Stack

**Frontend**
- Vanilla HTML5, CSS3, JavaScript — no framework, no build step
- Web Speech API for voice coaching narration
- `fetch`-based REST client (`js/api.js`)

**Backend**
- Node.js 18+ with Express 4
- bcryptjs — password hashing
- jsonwebtoken — JWT auth (7-day expiry by default)
- Mongoose 8 — MongoDB ODM
- axios — HTTP client (CV service proxy + LLM API calls)
- dotenv, cors, nodemon (dev)

**Database**
- MongoDB — three collections: `users`, `exercises`, `workoutsessions`

**Computer Vision Service**
- Python 3.10+ with Flask
- OpenCV + MediaPipe Pose — body landmark extraction at ~30 fps
- In-memory session state; video frames are never stored

**AI / LLM**
- Anthropic Claude (`claude-sonnet-4-6` by default)
- Only structured data is sent: exercise name, error code, severity, difficulty level
- 4-second request timeout; automatic fallback to predefined messages when no key is set or the call fails

---

## Prerequisites

- Node.js 18+
- Python 3.10+
- MongoDB running locally or a hosted connection string
- A webcam
- Chrome or Edge (required for `getUserMedia` and the Web Speech API)

---

## Setup & Running

### 1 — Python CV service

```bash
cd vision
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Verify: `http://localhost:5001/health`

### 2 — Node/Express backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env — set MONGO_URI, JWT_SECRET, and optionally LLM_API_KEY
npm run seed      # upserts 70+ exercises into MongoDB (safe to re-run)
npm start         # or: npm run dev  (nodemon watch mode)
```

Verify: `http://localhost:5000/api/health`

### 3 — Frontend (static, no build step)

```bash
cd frontend
npx serve .           # or: python3 -m http.server 5500
```

Open `http://localhost:5500` and set `CLIENT_ORIGIN` in `backend/.env` to
match that origin for CORS.

---

## Environment Variables

All options are documented in `backend/.env.example`. Copy it to `.env` and
fill in your values. Never commit the real `.env` file.

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `5000` | Express server port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/motionmentor` | MongoDB connection string |
| `JWT_SECRET` | *(required)* | Long random string — keep this secret |
| `JWT_EXPIRES_IN` | `7d` | JWT token lifetime |
| `VISION_SERVICE_URL` | `http://127.0.0.1:5001` | Python CV service base URL |
| `LLM_API_KEY` | *(blank — optional)* | Anthropic API key; leave blank to use predefined fallback messages |
| `LLM_API_URL` | `https://api.anthropic.com/v1/messages` | LLM endpoint |
| `LLM_MODEL` | `claude-sonnet-4-6` | Claude model to use |
| `CLIENT_ORIGIN` | `http://127.0.0.1:5500` | CORS-allowed frontend origin |

**LLM integration is optional.** If `LLM_API_KEY` is left blank the app uses
the 14 predefined coaching messages in `backend/utils/llm.js` and continues
to work normally.

---

## API Reference

All protected routes require a `Bearer <token>` Authorization header.

### Auth — `/api/auth`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/signup` | ❌ | Register; returns `{ token, user }` |
| POST | `/api/auth/signin` | ❌ | Log in; returns `{ token, user }` |
| GET  | `/api/auth/me` | ✅ | Get current user profile |
| PUT  | `/api/auth/preferences` | ✅ | Update `goal` and/or `voiceEnabled` |
| POST | `/api/auth/progress-level` | ✅ | Confirm level-up; body: `{ goal, newLevel }` |

### Exercises — `/api/exercises`

All exercise endpoints require auth.

| Method | Path | Description |
|---|---|---|
| GET | `/api/exercises` | List exercises; query params: `?goal=`, `?level=`, `?search=` |
| GET | `/api/exercises/goals` | All 7 goals with exercise counts and user's level per goal |
| GET | `/api/exercises/for-goal/:goal` | Exercises for a goal grouped by level, with lock status |
| GET | `/api/exercises/:key` | Single exercise with user-level-specific targets |

### Vision — `/api/vision`

All vision endpoints require auth.

| Method | Path | Description |
|---|---|---|
| POST | `/api/vision/session/start` | Start a CV session; body: `{ sessionId, exercise, difficulty }` |
| POST | `/api/vision/analyze-frame` | Send one frame (base64 JPEG); body: `{ sessionId, image, exercise, difficulty }` |
| POST | `/api/vision/session/end` | End session, persist record, update user stats; body: `{ sessionId, exercise, difficulty }` |

### Workouts — `/api/workouts`

All workout endpoints require auth.

| Method | Path | Description |
|---|---|---|
| POST | `/api/workouts` | Manually create a session record (bypasses CV) |
| GET  | `/api/workouts/history` | Recent sessions; query params: `?limit=` (max 100), `?goal=` |
| GET  | `/api/workouts/progress` | Full progress: global stats, weekly chart (8 weeks), personal bests, per-goal summaries |

### Health

```
GET /api/health  →  { "status": "ok", "service": "motionmentor-backend" }
```

---

## Exercise Library

70+ exercises spread across 7 goals and 3 difficulty levels, seeded by
`backend/seed/seedExercises.js`.

**Goals**

| Goal | Icon |
|---|---|
| General Fitness | 🏃 |
| Weight Management | ⚡ |
| Strength & Muscle | 💪 |
| Endurance | 🔥 |
| Flexibility & Mobility | 🧘 |
| Facial Yoga | 😊 |
| Stress & Relaxation | 🌿 |

**Categories:** Cardio, HIIT, Upper Body, Lower Body, Core, Full Body, Mobility, Face, Relaxation.

**CV-supported vs. guided:** Exercises with `cvSupported: true` (squats,
push-ups, lunges, planks, burpees, etc.) go through the full MediaPipe
analysis pipeline. Exercises with `cvSupported: false` (facial yoga, stretches,
relaxation) still count reps or time but skip pose analysis.

**Level targets:** Every exercise stores per-level targets (reps, seconds,
sets, rest, coaching notes) so difficulty scales automatically as a user
progresses. The `targetsForLevel(n)` method on the Exercise model returns the
best available match at or below the requested level.

---

## Scoring & Level Progression

Defined in `backend/utils/scoring.js`.

**Points per session** (max ~32 pts):
```
points = (formScore / 100 × 10) + min(correctReps, 20) + 2
```

**Level thresholds** (per goal, independent):

| Transition | Points needed | Min avg form score |
|---|---|---|
| Beginner → Intermediate | 80 | 65 |
| Intermediate → Advanced | 200 | 65 |

**Progress bar** = 60% points progress + 40% form score progress (weighted blend).

Each goal tracks progression independently — a user can be Intermediate in
Endurance while still a Beginner in Strength.

Level-up is **never automatic**. When both criteria are met the frontend
surfaces a prompt; the user must confirm. The backend re-validates criteria
at confirmation time and resets `levelPoints` to 0 for the new level.

---

## Adding a New Exercise

1. Add a document to `backend/seed/seedExercises.js` and re-run `npm run seed`.
2. If rep-based with CV support, add a `_update_<key>` handler in
   `vision/rep_counter.py`. Skip this step for time-based exercises like Plank.
3. Add a `_<key>` handler in `vision/form_analyzer.py` describing correct form
   and which landmarks to check.
4. Add an emoji/icon mapping in `frontend/js/exercises.js` (`exerciseEmoji`).

No other code changes are required — the REST API, LLM coaching, rep/form UI,
and progress tracking are all generic.

---

## Development Phases

This project was built incrementally, each phase independently runnable before
the next:

1. Landing page + authentication (JWT + bcrypt)
2. Dashboard, goals, levels, and exercise library
3. Webcam capture + MediaPipe Pose landmark extraction
4. Squat rep counting (first exercise end-to-end)
5. Squat form analysis with specific mistake detection
6. Animated trainer + Web Speech API voice feedback
7. Remaining exercises (rep counting + form analysis)
8. LLM integration for natural-language coaching (with automatic fallback)
9. Workout history, progress dashboard, and level progression
10. UI polish and final QA

---

## Production Notes

- **Session state** in the Python service is in-memory (per-process). This is
  fine for a single instance; use Redis for horizontal scaling.
- **Exercise auto-detection** (`vision/exercise_detector.py`) is a heuristic
  placeholder. The primary flow uses explicit exercise selection.
- The app contains no content that makes medical claims or promises specific
  fitness outcomes — this is a design requirement, not an oversight.
- Ensure `JWT_SECRET` is a long, randomly generated string in production and
  that `.env` is excluded from version control.

## Media Credits

All exercise demonstration GIFs used in this project were sourced from Google Images. All credits go to their respective original owners. These GIFs are used solely for educational and learning purposes and are not intended for any commercial use.
