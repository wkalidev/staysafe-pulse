/// <reference types="vite/client" />
import type { PulseApi } from '../shared/ipc';

declare global {
  interface Window {
    pulse: PulseApi;
  }
}

export {};
