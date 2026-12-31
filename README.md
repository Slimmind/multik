# Multik - Multimedia Converter & Transcriber

Multik is a high-performance web-based application for processing multimedia files, powered by **Bun.js**. It allows users to convert videos to audio, transcribe audio to text, and AI-correct transcriptions.

The project features a modern React frontend bundled with Bun and a streamlined, modernized **ESM** backend running on Bun.

## Features

- **Video to Audio Conversion**: Upload video files and convert them to high-quality MP3.
- **Audio to Text Transcription**: Transcribe audio files using whisper.cpp (local execution via a Python wrapper).
- **AI Text Correction**: Automated error correction using Google Gemini AI.
- **Real-time Progress**: Live tracking via Socket.IO. The job list survives a page reload, but not closing the tab or restarting the server.
- **Modern UI**: MacOS-inspired glassmorphism, dark mode, and drag-and-drop support.

## Tech Stack

- **Runtime**: [Bun.js](https://bun.sh/)
- **Frontend**: React 19, bundled with `Bun.build`
- **Backend**: Express (ESM), Socket.IO 4
- **Processing**: FFmpeg (multimedia), whisper.cpp (transcription)
- **AI**: Google Gemini Pro

## Prerequisites

- **Bun**: [v1.1+](https://bun.sh/)
- **Python**: v3.8+ (for the whisper.cpp wrapper)
- **FFmpeg**: Must be installed and available in system PATH
- **whisper.cpp**: built locally with the `base` model; set `WHISPER_CPP_DIR` to its directory

## Installation

1.  Clone the repository:
    ```bash
    git clone https://github.com/slimmind/multik.git
    cd multik
    ```

2.  Install dependencies:
    ```bash
    bun install
    ```

3.  Set up environment variables:
    Create a `.env` file in the root directory:
    ```env
    GEMINI_API_KEY=your_google_gemini_api_key
    ```

## Development

```bash
bun run dev
```

This builds the frontend, rebuilds it on changes in `src/`, and starts the server.
Open `http://localhost:3000` in your browser.

## Production

To build and run the production-ready application:

1.  Build the frontend:
    ```bash
    bun run build
    ```

2.  Start the integrated server:
    ```bash
    bun start
    ```

    Open `http://localhost:3000` in your browser.

## Tests

```bash
bun test
bun run typecheck
```

## License

MIT