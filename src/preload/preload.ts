import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import { IPC, type PulseApi, type VitalsEvent } from '../shared/ipc';

// Minimal, typed bridge. No Node APIs, no SDK, no API key reach the window.
const api: PulseApi = {
  info: () => ipcRenderer.invoke(IPC.info),
  start: () => ipcRenderer.invoke(IPC.start),
  stop: () => ipcRenderer.invoke(IPC.stop),
  setTelemetry: (enabled) => ipcRenderer.invoke(IPC.telemetry, enabled === true),
  setHideCamera: (hide) => ipcRenderer.invoke(IPC.hideCamera, hide !== false),
  copyText: (text) => ipcRenderer.invoke(IPC.copy, String(text)),
  simulateSpike: () => ipcRenderer.send(IPC.simSpike),
  onEvent: (listener) => {
    const handler = (_event: IpcRendererEvent, payload: VitalsEvent) => listener(payload);
    ipcRenderer.on(IPC.event, handler);
    return () => {
      ipcRenderer.removeListener(IPC.event, handler);
    };
  },
};

contextBridge.exposeInMainWorld('pulse', api);
