# CaptureDesk 🎥
*Capital Compute Take-Home Assignment*

### 📹 System Walkthrough
> Watch the app in action: Full demo of screen selection, independent streams, the new floating overlay timer, UUID saving, and the FFmpeg export!
>
> **[screen.webm](https://github.com/user-attachments/assets/a8e82224-2916-49e7-99b0-d489245cd22a)**

Hey! Welcome to **CaptureDesk**. 

I built this desktop application as part of the Capital Compute take-home project challenge. The goal was to build a clean, cross-platform app that can independently record a user's screen (or specific window) and their webcam. I wanted to keep it lightweight, so I built it using **Electron** and **TypeScript** with a vanilla HTML/CSS frontend—no heavy frameworks, just raw performance.

## ✨ What It Does (Core Requirements)
- **Source Selection:** Grabs all available screens and windows using Electron's `desktopCapturer` and lets you pick exactly what you want to record.
- **Optional Webcam:** You can toggle your webcam on or off. If it's on, it records alongside the screen. 
- **Independent Streams:** Screen and webcam feeds are recorded as separate `.webm` files (they do not merge automatically by default, keeping the raw streams intact).
- **UUID Organizing:** Every time you hit record, the app generates a random UUID and saves the session files into a fresh folder (e.g., `videos/4a12ffac-.../screen.webm`).

## 🎯 Extra Goals Achieved
I wanted to go a bit beyond the base requirements, so I also implemented:
- **Floating Timer Widget (Always on Top):** When you start recording the entire screen, you don't need to keep the main CaptureDesk application open and cluttering your video. Instead, a sleek, translucent floating widget window pops up on your screen. It features a live stopwatch and a "Stop" button. Because it sits globally on top of all your windows, you can minimize the main app and comfortably control your recording directly from the widget!
- **Post-Recording Flow:** Added a "Recording Complete" section that lets you:
  - **Open the folder directly** in your system's File Explorer.
  - **Rename the session folder** right from the UI so it's not stuck as a random UUID.
- **FFmpeg Integration (Bonus):** Included an "Export as MP4" hook backed by `fluent-ffmpeg` that can composite and merge the webcam on top of the screen recording if you want a singular file.

## 📐 Architecture & Initial Wireframes
This application was built strictly following the foundational logic and design blueprints provided:
1. **The Architecture Flowchart:** Guided the implementation across 6 distinct phases—from basic Electron setup (Phase 1) to `desktopCapturer` IPC bridging (Phase 3), independent Blob manipulation (Phase 5), and finally the post-recording complete UX (Phase 6).
2. **The UI Wireframe block:** Formed the basis of my vanilla HTML/CSS layout (Sources Grid -> Webcam Toggle -> Controls -> Post-Recording Complete block), ensuring the final product matches the structural requirements seamlessly without a bloated CSS library.

*<img width="1035" height="757" alt="Screenshot 2026-04-06 122238" src="https://github.com/user-attachments/assets/edd73080-1e51-4b7a-b3cc-592c262e3a67" />*

*<img width="767" height="777" alt="Screenshot 2026-04-06 122416" src="https://github.com/user-attachments/assets/c1beea12-6c37-48d3-a85e-bb0a943e0c08" />*

## 🛠 Tech Stack
- **Framework:** Electron
- **Language:** TypeScript
- **UI:** Vanilla HTML, CSS, JavaScript (Renderer)
- **Media:** WebRTC (`navigator.mediaDevices`), `MediaRecorder API`

---

## 🧠 Thought Process & Challenges

### Why This Architecture?
When approaching this challenge, the most important decision was preserving the strict security boundary between the Chromium frontend (UI) and the Node.js backend (`fs`). I intentionally disabled `nodeIntegration` in the renderer and built a secure `preload.ts` bridge using `<contextBridge>`. This guarantees the UI can trigger file-system saves without exposing native APIs directly to the DOM, hitting production-grade security standards.

Instead of writing a massive Base64 string to IPC (which can crash browser memory), I utilized `Blob.arrayBuffer()` to chunk the video data and transport it cleanly as raw binary, maximizing memory efficiency during heavy recordings.

### Challenges Faced
1. **Handling Dual Streams Without Freezing:** Booting up the screen recorder and the webcam concurrently meant dealing asynchronously with massive blobs of data. If the user recorded for 30 minutes, writing that perfectly into sync presented a challenge. The solution was instancing two separate, isolated `MediaRecorder` instances—so if one lagged, it wouldn't kill the other stream.
2. **"Empty" Webcam Streams:** If a user ticked the webcam box but their OS blocked the camera, the app would crash on an unhandled promise. I successfully refactored the UI logic to cleanly catch permission denials natively, reset the toggle UI, and allow the screen recording to safely proceed uninterrupted.
3. **Electron's CSP Limitations:** Getting raw video feeds to loop back directly into the UI's `<video>` tag resulted in Content-Security-Policy violations early dynamically. It forced me to dive deep into Electron's header configs to securely allow blob URIs explicitly within the `media-src` CSP tags without compromising the whole app.

---

## 🚀 How to Run It Locally

If you're reviewing this project, getting it running is super straightforward. You just need **Node.js** installed.

1. **Clone the repo** to your machine.
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Start the app:**
   ```bash
   npm run dev
   ```
   *(This script compiles the TypeScript, moves the CSS/HTML to the `dist` folder, and boots up Electron.)*

---

## 📂 Folder Structure

```text
CaptureDesk/
├── scripts/
│   └── copy-assets.js        # Build script to move HTML/CSS to dist
├── src/
│   ├── main/
│   │   ├── main.ts           # Electron Main Process (Node environment)
│   │   └── preload.ts        # ContextBridge for secure IPC
│   └── renderer/
│       ├── index.html        # Main App UI
│       ├── overlay.html      # Floating Timer Widget UI
│       ├── renderer.ts       # Application logic (Web environment)
│       └── styles.css        # Vanilla CSS styling
├── videos/                   # Auto-generated recording output directory
├── package.json              # App configuration and dependencies
├── tsconfig.json             # TypeScript configuration
└── .gitignore                # Git ignored files and directories
```
*(Note: Structure optimized for clarity. Excludes node_modules, generated dist/ outputs.)*

---

## 🚧 Known Limitations & Edge Cases

No app is perfect, and handling desktop environments can be tricky. Here are a few things I kept in mind and handled, along with some current limitations:
- **Camera Permissions:** If the user denies camera access (or if no camera exists), the app gracefully catches the error, turns the toggle back off, and alerts the user without crashing the app.
- **Mid-Recording Interruptions:** If you quit the app forcefully while it's recording, the buffers aren't fully flushed to the `fs`, meaning the video files might corrupt or be lost. Implementing an aggressive `before-quit` handler to flush chunks would be the next step.
- **Audio:** Currently, the app captures the webcam's microphone feed but not system audio for the screen recording (setting up loopback audio routing requires specific OS-level tweaks that are out of scope for the basics). 
- **Merge/Export Speed:** The FFmpeg merge relies on your machine's CPU. For incredibly long recordings, clicking "Export as MP4" will take time and might block the thread if not offloaded to a worker process in the future.

Thanks for checking out the project! Feel free to poke around the source code—especially `src/main/main.ts` where the file system magic happens, and `src/renderer/renderer.ts` where the WebRTC streams are managed.
