# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun run dev      # Dev server: builds, watches src/ for changes, spawns server.ts as subprocess
bun start        # Production: serve pre-built dist/ on port 3000
bun run build    # Build frontend: clean dist/, Bun.build (minified), inject CSS into index.html
bun test         # Run tests with happy-dom
bun test --watch
bun test --coverage
```

## Environment

Copy `.env.example` to `.env`. Key variables:
- `PORT`, `TIMEOUT`, `FFMPEG_THREADS`, `FFMPEG_VIDEO_BITRATE`, `FFMPEG_PRESET`
- `UPLOADS_DIR`, `OUTPUT_DIR`, `DIST_DIR`
- `GEMINI_API_KEY` — required for AI text correction
- `MAX_FILE_SIZE` — env default 5 GB, config.ts default 100 GB

**External binaries required (not npm):** `ffmpeg`, `ffprobe`, `whisper.cpp`

Whisper path is **hardcoded** in `server/scripts/transcribe.py:17` as `/home/slim/whisper.cpp` — not configurable via env.

## Architecture

**Runtime:** Bun.js throughout. No Vite/Webpack — `bundler.ts` runs `Bun.build()`, `dev.ts` replaces a dev server.

**Stack:** Express 5 (ESM) + Socket.IO 4 backend; React 19 frontend; TypeScript everywhere.

### Backend (`server/`)

Single-job-at-a-time processing pipeline:

- `server.ts` — entry point, wires Express + Socket.IO on one HTTP server
- `server/config.ts` — all env vars, typed `Config` object
- `server/routes/api.ts` — 6 REST routes + Multer upload
- `server/socket/SocketHandler.ts` — singleton, maps `clientId → socket.id`, `emitToClient()`
- `server/services/JobService.ts` — in-memory `Map<string, ExtendedJob>`; persists to `jobs.json` every 60s; on startup scans `output/` for untracked files (assigned `clientId: 'recovered'`)
- `server/services/QueueService.ts` — single `isConverting` flag; routes to `FFmpegService` or `TranscriptionService` by `job.mode`
- `server/services/FFmpegService.ts` — spawns ffmpeg via `Bun.spawn()`; parses stderr for progress; supports hardware (`h264_v4l2m2m`, RPi-only) and software (`libx264`) encoding
- `server/services/TranscriptionService.ts` — spawns `transcribe.py`; parses `[DURATION]`/`[STATUS]` stdout tokens; simulates progress with `setInterval`; language hardcoded to `ru`
- `server/scripts/transcribe.py` — Python wrapper for whisper.cpp binary; chunks audio >5 min into 300s segments

**REST API:** `GET /jobs/:clientId`, `POST /upload`, `POST /cancel`, `POST /delete`, `POST /transcribe`, `GET /system-info`, `POST /correct`

**Socket.IO events to client:** `status_change`, `progress`, `complete` (with url/compressionRatio/duration), `error`, `thumbnail`, `complex_progress`

### Job Modes

| Mode | Pipeline |
|---|---|
| `video` | MOV/etc → MP4 via FFmpeg |
| `audio` | MP4/etc → MP3 via FFmpeg |
| `transcription` | audio → `.txt` via whisper.cpp |
| `complex` | 3-stage chain: video→MP4 → MP4→MP3 → MP3→transcription |

### Frontend (`src/`)

Client identity is a UUID in `localStorage` (`multik_client_id`), used to match Socket.IO events and `GET /jobs/:clientId` to the session.

- `src/hooks/` — all state/effects split into hooks: `useInit`, `useSocket`, `useJobs`, `useJobActions`, `useUploadQueue`, `useNotifications`
- `src/locales/ru.json` — all UI strings in Russian; accessed via `t()` in `i18n.ts`
- `src/App.tsx` — top-level component wiring all hooks
- Socket.IO client is loaded globally via `window.io` (script tag in `index.html` pointing to `/socket.io/socket.io.js`)
- Client-side uploads are serialized by `useUploadQueue` (XHR for progress events)

### Key Constraints

- **Serial processing**: exactly one job converts at a time (server) and one upload at a time (client)
- **Hardware encoder** `h264_v4l2m2m` is Raspberry Pi 4–specific; `SystemController` detects RPi via `/proc/device-tree/model`; `EncodingToggle` UI only appears on RPi
- **No authentication**: any client knowing the URL can upload and view recovered files
- **Job recovery**: on startup, files in `output/` not in `jobs.json` become visible to all clients as `clientId: 'recovered'`
