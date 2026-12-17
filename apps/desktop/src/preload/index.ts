import { contextBridge, ipcRenderer } from 'electron';
import type { DetectedGame } from '../main/detect';

contextBridge.exposeInMainWorld('api', {
  detectGames: (): Promise<DetectedGame[]> => ipcRenderer.invoke('games:detect'),
});

export interface ApiBridge {
  detectGames: () => Promise<DetectedGame[]>;
}

declare global {
  interface Window {
    api: ApiBridge;
  }
}
