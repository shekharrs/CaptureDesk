import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
    getSources: () => ipcRenderer.invoke('get-sources'),

    saveRecording: (data: { buffer: ArrayBuffer; filename: string; sessionId: string }) =>
        ipcRenderer.invoke('save-recording', {
            buffer: Buffer.from(data.buffer),  // ← convert before sending over IPC
            filename: data.filename,
            sessionId: data.sessionId
        }),

    openFolder: (folderPath: string) =>
        ipcRenderer.invoke('open-folder', folderPath),

    renameSession: (data: { oldPath: string; newName: string }) =>
        ipcRenderer.invoke('rename-session', data),

    mergeRecordings: (folderPath: string) =>
        ipcRenderer.invoke('merge-recordings', folderPath),
        
    openOverlay: () => ipcRenderer.invoke('open-overlay'),
    closeOverlay: () => ipcRenderer.invoke('close-overlay'),
    overlayStopClicked: () => ipcRenderer.invoke('overlay-stop-clicked'),
    onForceStop: (callback: () => void) => ipcRenderer.on('force-stop-recording', () => callback())
});