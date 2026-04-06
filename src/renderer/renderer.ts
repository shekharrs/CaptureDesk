/// <reference path="./global.d.ts" />

let selectedSourceId: string | null = null;
let screenRecorder: MediaRecorder | null = null;
let webcamRecorder: MediaRecorder | null = null;
let screenChunks: Blob[] = [];
let webcamChunks: Blob[] = [];
let sessionId: string = '';
let savedFolderPath: string = '';
let timerInterval: any = null;
let seconds = 0;

const sourcesGrid = document.getElementById('sources-grid')!;
const refreshBtn = document.getElementById('refresh-btn')!;
const startBtn = document.getElementById('start-btn') as HTMLButtonElement;
const stopBtn = document.getElementById('stop-btn') as HTMLButtonElement;
const webcamToggle = document.getElementById('webcam-toggle') as HTMLInputElement;
const webcamPreview = document.getElementById('webcam-preview') as HTMLVideoElement;
const timerEl = document.getElementById('timer')!;
const statusEl = document.getElementById('status')!;
const completeSection = document.getElementById('complete-section')!;
const savedPathEl = document.getElementById('saved-path')!;
const openFolderBtn = document.getElementById('open-folder-btn')!;
const renameInput = document.getElementById('rename-input') as HTMLInputElement;
const renameBtn = document.getElementById('rename-btn')!;
const mergeBtn = document.getElementById('merge-btn') as HTMLButtonElement;
const screenPreview = document.getElementById('screen-preview') as HTMLVideoElement;
const previewContainer = document.getElementById('preview-container')!;
const overlayTimerEl = document.getElementById('overlay-timer')!;
const overlayStopBtn = document.getElementById('overlay-stop-btn')!;

overlayStopBtn.addEventListener('click', () => {
    stopBtn.click();
});

loadSources();

async function loadSources() {
    statusEl.textContent = 'Loading sources...';
    try {
        const sources = await window.electronAPI.getSources();
        sourcesGrid.innerHTML = '';
        sources.forEach((source: any) => {
            const card = document.createElement('div');
            card.className = 'source-card';
            card.innerHTML = `
                <img src="${source.thumbnail}" alt="${source.name}" />
                <div class="source-name">${source.name}</div>
            `;
            card.addEventListener('click', () => {
                document.querySelectorAll('.source-card').forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                selectedSourceId = source.id;
                checkStartCondition();
                statusEl.textContent = `Selected: ${source.name}`;
            });
            sourcesGrid.appendChild(card);
        });
        statusEl.textContent = '';
    } catch (err) {
        statusEl.textContent = 'Failed to load sources. Try refreshing.';
        console.error('loadSources error:', err);
    }
}

refreshBtn.addEventListener('click', loadSources);

webcamToggle.addEventListener('change', async () => {
    if (webcamToggle.checked) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            webcamPreview.srcObject = stream;
            webcamPreview.style.display = 'block';
            statusEl.textContent = 'Webcam enabled.';
        } catch {
            webcamToggle.checked = false;
            statusEl.textContent = 'Camera permission denied.';
        }
    } else {
        if (webcamPreview.srcObject) {
            (webcamPreview.srcObject as MediaStream).getTracks().forEach(t => t.stop());
            webcamPreview.srcObject = null;
        }
        webcamPreview.style.display = 'none';
        statusEl.textContent = '';
    }
    checkStartCondition();
});

function checkStartCondition() {
    if (selectedSourceId || webcamToggle.checked) {
        startBtn.disabled = false;
    } else {
        startBtn.disabled = true;
    }
}

function startTimer() {
    seconds = 0;
    timerEl.textContent = '00:00';
    overlayTimerEl.textContent = '00:00';
    timerEl.classList.add('recording-active');
    timerInterval = setInterval(() => {
        seconds++;
        const m = String(Math.floor(seconds / 60)).padStart(2, '0');
        const s = String(seconds % 60).padStart(2, '0');
        const formatted = `${m}:${s}`;
        timerEl.textContent = formatted;
        overlayTimerEl.textContent = formatted;
    }, 1000);
}

function stopTimer() {
    clearInterval(timerInterval);
    timerEl.textContent = '00:00';
    overlayTimerEl.textContent = '00:00';
    timerEl.classList.remove('recording-active');
}

startBtn.addEventListener('click', async () => {
    if (!selectedSourceId && !webcamToggle.checked) return;

    sessionId = crypto.randomUUID();
    savedFolderPath = '';
    screenChunks = [];
    webcamChunks = [];
    completeSection.style.display = 'none';

    try {
        if (selectedSourceId) {
            const screenStream = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: {
                    mandatory: {
                        chromeMediaSource: 'desktop',
                        chromeMediaSourceId: selectedSourceId
                    }
                } as any
            });

            // ← Safe mimeType selection
            const screenMime = MediaRecorder.isTypeSupported('video/webm; codecs=vp9')
                ? 'video/webm; codecs=vp9'
                : 'video/webm';

            screenPreview.srcObject = screenStream;
            previewContainer.style.display = 'block';
            sourcesGrid.style.display = 'none'; // hide sources to put focus on recording

            screenRecorder = new MediaRecorder(screenStream, { mimeType: screenMime });
            screenRecorder.ondataavailable = (e) => { if (e.data.size > 0) screenChunks.push(e.data); };
            screenRecorder.start(1000);
        }

        if (webcamToggle.checked && webcamPreview.srcObject) {
            const webcamStream = webcamPreview.srcObject as MediaStream;
            webcamRecorder = new MediaRecorder(webcamStream, { mimeType: 'video/webm' });
            webcamRecorder.ondataavailable = (e) => { if (e.data.size > 0) webcamChunks.push(e.data); };
            webcamRecorder.start(1000);
        }

        startBtn.disabled = true;
        stopBtn.disabled = false;
        startTimer();
        statusEl.textContent = 'Recording...';

    } catch (err) {
        statusEl.textContent = 'Failed to start recording. Check permissions.';
        console.error('startRecording error:', err);
    }
});

stopBtn.addEventListener('click', async () => {
    stopTimer();
    statusEl.textContent = 'Saving...';
    stopBtn.disabled = true;

    const savePromises: Promise<void>[] = [];

    if (screenRecorder && screenRecorder.state !== 'inactive') {
        savePromises.push(new Promise((resolve) => {
            screenRecorder!.onstop = async () => {
                const blob = new Blob(screenChunks, { type: 'video/webm' });
                const buffer = await blob.arrayBuffer();
                savedFolderPath = await window.electronAPI.saveRecording({
                    buffer,
                    filename: 'screen.webm',
                    sessionId
                });
                resolve();
            };
            screenRecorder!.stop();
        }));
    }

    if (webcamRecorder && webcamRecorder.state !== 'inactive') {
        savePromises.push(new Promise((resolve) => {
            webcamRecorder!.onstop = async () => {
                const blob = new Blob(webcamChunks, { type: 'video/webm' });
                const buffer = await blob.arrayBuffer();
                const path = await window.electronAPI.saveRecording({
                    buffer,
                    filename: 'webcam.webm',
                    sessionId
                });
                savedFolderPath = path;
                resolve();
            };
            webcamRecorder!.stop();
        }));
    }

    await Promise.all(savePromises);

    // Clean up webcam
    if (webcamPreview.srcObject) {
        (webcamPreview.srcObject as MediaStream).getTracks().forEach(t => t.stop());
        webcamPreview.srcObject = null;
        webcamPreview.style.display = 'none';
        webcamToggle.checked = false;
    }

    // Clean up screen preview
    if (screenPreview.srcObject) {
        (screenPreview.srcObject as MediaStream).getTracks().forEach(t => t.stop());
        screenPreview.srcObject = null;
        previewContainer.style.display = 'none';
        sourcesGrid.style.display = 'grid'; // bring back the source grid
        selectedSourceId = null; // Reset selection so you must pick again
        document.querySelectorAll('.source-card').forEach(c => c.classList.remove('selected'));
        checkStartCondition();
    }

    statusEl.textContent = 'Recording saved.';
    startBtn.disabled = false;
    completeSection.style.display = 'block';
    savedPathEl.textContent = savedFolderPath;
});

openFolderBtn.addEventListener('click', () => {
    window.electronAPI.openFolder(savedFolderPath);
});

renameBtn.addEventListener('click', async () => {
    const newName = renameInput.value.trim();
    if (!newName) return;
    const newPath = await window.electronAPI.renameSession({
        oldPath: savedFolderPath,
        newName
    });
    savedFolderPath = newPath;
    savedPathEl.textContent = newPath;
    renameInput.value = '';
    statusEl.textContent = 'Session renamed.';
});

mergeBtn.addEventListener('click', async () => {
    if (!savedFolderPath) return;
    mergeBtn.disabled = true;
    const oldText = mergeBtn.textContent;
    mergeBtn.textContent = 'Exporting (This may take a while)...';
    statusEl.textContent = 'Exporting to MP4...';

    try {
        const finalPath = await window.electronAPI.mergeRecordings(savedFolderPath);
        statusEl.textContent = `Successfully exported MP4 to folder!`;
    } catch (err) {
        console.error('Merge error:', err);
        statusEl.textContent = 'Merge failed. Check console for details.';
    } finally {
        mergeBtn.textContent = oldText;
        mergeBtn.disabled = false;
    }
});