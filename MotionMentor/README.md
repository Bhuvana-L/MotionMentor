# MotionMentor – AI Exercise Coach

A full-stack AI-powered exercise coaching platform. Users sign up, choose a
fitness goal and difficulty, pick an exercise, watch an animated trainer
demonstrate it, then perform it live in front of their webcam. Real-time
pose estimation (MediaPipe Pose, via a Python/OpenCV service) counts reps,
detects specific form mistakes, and an LLM turns those detections into
natural spoken/text coaching — all narrated by a lightweight animated
trainer using the Web Speech API.

> MotionMentor provides general fitness guidance. It does not provide
> medical advice, diagnose injuries, or guarantee weight-loss results.

---

## Architecture

```
Browser (HTML/CSS/JS, no frameworks)
   │  webcam frames + REST calls
   ▼
Node.js + Express backend  ───────►  MongoDB (users, exercises, sessions)
   │  proxies frames                  │
   │  calls LLM for coaching text     │
   ▼                                  │
Python Flask CV service (OpenCV + MediaPipe Pose)
   - pose_detector.py   → landmark extraction
   - rep_counter.py     → exercise-specific rep state machines
   - form_analyzer.py   → exercise-specific mistake detection
   - feedback_messages.py → fallback coaching text
```

Raw video frames only ever reach the Python CV service (in-memory, never
persisted). Only structured results (landmarks, rep counts, error codes)
travel to the Node backend, and only error codes/severity — never
frames — are sent to the LLM.

## Project structure

```
MotionMentor/
├── frontend/        HTML + CSS + vanilla JS (8 pages)
├── backend/          Express REST API + MongoDB models
├── vision/           Python Flask + OpenCV + MediaPipe Pose service
└── README.md
```

## Prerequisites

- Node.js 18+
- Python 3.10+
- MongoDB running locally (or a connection string to a hosted instance)
- A webcam + a browser that supports `getUserMedia` and the Web Speech API
  (Chrome or Edge recommended)

## 1. Start the Python CV service

```bash
cd vision
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Runs on `http://localhost:5001`. Check `http://localhost:5001/health`.

## 2. Start the Node/Express backend

```bash
cd backend
npm install
cp .env.example .env
# edit .env: set MONGO_URI, JWT_SECRET, and optionally LLM_API_KEY
npm run seed        # populates the 10 starter exercises
npm start            # or: npm run dev (with nodemon)
```

Runs on `http://localhost:5000`. Check `http://localhost:5000/api/health`.

**LLM integration is optional.** If `LLM_API_KEY` is left blank in `.env`,
the app automatically uses the predefined coaching messages in
`backend/utils/llm.js` / `vision/feedback_messages.py` and continues to
work normally.

## 3. Serve the frontend

The frontend is static HTML/CSS/JS — no build step. Serve it with any
static file server, e.g.:

```bash
cd frontend
npx serve .          # or: python3 -m http.server 5500
```

Open `http://localhost:5500` (or whatever port your static server uses)
and set `CLIENT_ORIGIN` in `backend/.env` to match it for CORS.

## Exercise library

Squat, Push-up, Lunge, Jumping Jack, High Knees, Mountain Climber, Bicep
Curl, Shoulder Press, Plank, Glute Bridge — spanning Cardio, HIIT, Upper
Body, Lower Body, and Core categories.

**Adding a new exercise:**
1. Add a document to `backend/seed/seedExercises.js` and re-run `npm run seed`.
2. Add a `_update_<key>` handler in `vision/rep_counter.py` (skip if time-based like Plank).
3. Add a `_<key>` handler in `vision/form_analyzer.py` describing what "good form" looks like.
4. Add an emoji/icon mapping in `frontend/js/exercises.js` (`exerciseEmoji`).

No other code changes are required — the rest of the pipeline (REST APIs,
LLM coaching, rep/form UI, progress tracking) is generic.

## Development phases

This project was built in the following stages, each of which runs
independently before the next was added:

1. Landing page + authentication (JWT + bcrypt)
2. Dashboard + goals + levels + exercise library
3. Webcam capture + MediaPipe Pose landmark extraction
4. Squat detection + rep counting
5. Squat form analysis (specific mistake detection)
6. Animated trainer + Web Speech API voice feedback
7. Remaining 9 exercises (rep counting + form analysis)
8. LLM integration for natural-language coaching (with fallback)
9. Workout history + progress dashboard + level progression
10. UI polish

## Notes on scope / production hardening

- Session state in the Python service is in-memory (per-process) — fine for
  a single instance; move to Redis for horizontal scaling.
- The exercise auto-detector (`vision/exercise_detector.py`) is a simple
  heuristic placeholder; the primary flow uses explicit exercise selection.
- No exercise/coaching content in this app makes medical claims or promises
  specific weight-loss outcomes, per design requirements.
