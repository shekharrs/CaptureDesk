export { };

declare global {
    interface Window {
        electronAPI: {
            getSources: () => Promise<any[]>;
            saveRecording: (data: { buffer: ArrayBuffer; filename: string; sessionId: string }) => Promise<string>;
            openFolder: (folderPath: string) => Promise<void>;
            renameSession: (data: { oldPath: string; newName: string }) => Promise<string>;
            mergeRecordings: (folderPath: string) => Promise<string>;
            openOverlay: () => Promise<void>;
            closeOverlay: () => Promise<void>;
            overlayStopClicked: () => Promise<void>;
            onForceStop: (callback: () => void) => void;
        };
    }
}