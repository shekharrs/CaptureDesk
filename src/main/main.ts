import { app, BrowserWindow, ipcMain, desktopCapturer, shell } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';

if (ffmpegStatic) {
    ffmpeg.setFfmpegPath(ffmpegStatic as string);
}
let mainWindow: BrowserWindow;
let overlayWindow: BrowserWindow | null = null;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1100,
        height: 750,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            webSecurity: false, // required for desktopCapturer streams
            preload: path.join(__dirname, 'preload.js')
        }
    });

    // After build: dist/main/main.js -> dist/renderer/index.html
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
}

app.whenReady().then(createWindow);

ipcMain.handle('open-overlay', () => {
    if (overlayWindow) return;
    overlayWindow = new BrowserWindow({
        width: 250,
        height: 60,
        x: 50,
        y: 50,
        frame: false,
        transparent: true,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    // We can load an HTML file that sits relative to index.html
    overlayWindow.loadFile(path.join(__dirname, '../renderer/overlay.html'));
});

ipcMain.handle('close-overlay', () => {
    if (overlayWindow) {
        overlayWindow.close();
        overlayWindow = null;
    }
});

ipcMain.handle('overlay-stop-clicked', () => {
    if (mainWindow) {
        // Send a message to the main renderer window to trigger the stop button logic
        mainWindow.webContents.send('force-stop-recording');
    }
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

// Get all screens and windows
ipcMain.handle('get-sources', async () => {
    const sources = await desktopCapturer.getSources({
        types: ['screen', 'window'],
        thumbnailSize: { width: 320, height: 180 }
    });
    return sources.map(source => ({
        id: source.id,
        name: source.name,
        thumbnail: source.thumbnail.toDataURL()
    }));
});

// Save recording buffer to disk
ipcMain.handle('save-recording', async (_event, { buffer, filename, sessionId }) => {
    const dir = path.join(process.cwd(), 'videos', sessionId);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), Buffer.from(buffer));
    return dir;
});

// Merge recordings into an MP4
ipcMain.handle('merge-recordings', async (_event, folderPath: string) => {
    return new Promise((resolve, reject) => {
        const screenPath = path.join(folderPath, 'screen.webm');
        const webcamPath = path.join(folderPath, 'webcam.webm');
        const outputPath = path.join(folderPath, 'final.mp4');

        const hasScreen = fs.existsSync(screenPath);
        const hasWebcam = fs.existsSync(webcamPath);

        if (!hasScreen && !hasWebcam) {
            return reject(new Error('No video files found.'));
        }

        if (hasScreen && !hasWebcam) {
            // Only screen recording, convert to MP4
            ffmpeg(screenPath)
                .videoCodec('libx264')
                .outputOptions('-pix_fmt yuv420p')
                .output(outputPath)
                .on('end', () => resolve(outputPath))
                .on('error', (err) => reject(err))
                .run();
        } else if (!hasScreen && hasWebcam) {
            // Only webcam recording, convert to MP4
            ffmpeg(webcamPath)
                .videoCodec('libx264')
                .audioCodec('aac')
                .outputOptions('-pix_fmt yuv420p')
                .output(outputPath)
                .on('end', () => resolve(outputPath))
                .on('error', (err) => reject(err))
                .run();
        } else {
            // Both exist, composition: place webcam in bottom-right corner
            // using filter_complex
            ffmpeg(screenPath)
                .input(webcamPath)
                .complexFilter([
                    '[1:v]scale=iw/4:-1[webcam]',
                    '[0:v][webcam]overlay=W-w-10:H-h-10:shortest=1'
                ])
                .videoCodec('libx264')
                .audioCodec('aac')
                .outputOptions('-pix_fmt yuv420p')
                .output(outputPath)
                .on('end', () => resolve(outputPath))
                .on('error', (err) => reject(err))
                .run();
        }
    });
});

// Open the session folder in file explorer
ipcMain.handle('open-folder', async (_event, folderPath: string) => {
    shell.openPath(folderPath);
});

// Rename session folder
ipcMain.handle('rename-session', async (_event, { oldPath, newName }) => {
    const parent = path.dirname(oldPath);
    const newPath = path.join(parent, newName);
    fs.renameSync(oldPath, newPath);
    return newPath;
});