import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { BrowserWindow, Menu, app, clipboard, ipcMain, net, powerMonitor, protocol, session } from 'electron';
import type { IpcMainEvent, IpcMainInvokeEvent } from 'electron';
import { DEMO_SCENES, IPC, type AppInfo, type DemoScene, type VitalsEvent } from '../shared/ipc';
import { SdkSource } from './sdk-source';
import { SimSource } from './sim-source';
import { withoutPixels } from '../core/preview';
import { VitalsController } from './vitals';

const ROOT = app.getAppPath();
const RENDERER_DIR = path.join(ROOT, 'dist', 'renderer');
const ORIGIN = 'app://bundle';

// The key lives in the main process only. It is never sent to the window.
loadEnv({ path: path.join(ROOT, '.env'), quiet: true });
const API_KEY = (process.env.SMARTSPECTRA_API_KEY ?? '').trim();

const demoArg = process.argv.find((a) => a.startsWith('--demo='))?.slice('--demo='.length);
const DEMO: DemoScene | null = (DEMO_SCENES as readonly string[]).includes(demoArg ?? '') ? (demoArg as DemoScene) : null;
const SIMULATE = process.argv.includes('--simulate') || DEMO != null;

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'none'",
  "media-src 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "worker-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json',
};

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

let win: BrowserWindow | null = null;
let telemetry = false;
// "Hide my camera image", on by default: the SDK still gets every frame, but no
// pixels are sent to the window, only the frame size for the outline.
let hideCamera = true;

function send(event: VitalsEvent): void {
  if (!win || win.isDestroyed()) return;
  if (event.type === 'preview' && hideCamera) {
    win.webContents.send(IPC.event, { type: 'preview', ...withoutPixels(event) });
    return;
  }
  win.webContents.send(IPC.event, event);
}

// --sim-no-chest: simulate a chest out of view, to exercise the pulse-only fallback.
const SIM_NO_CHEST = SIMULATE && process.argv.includes('--sim-no-chest');

const controller = new VitalsController(
  (emit) => (SIMULATE ? new SimSource(emit, SIM_NO_CHEST) : new SdkSource(API_KEY, emit)),
  send,
);

function serveBundle(): void {
  protocol.handle('app', async (request) => {
    const url = new URL(request.url);
    if (url.host !== 'bundle') return new Response('Not found', { status: 404 });
    const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = path.normalize(path.join(RENDERER_DIR, rel));
    if (!file.startsWith(RENDERER_DIR + path.sep)) return new Response('Forbidden', { status: 403 });
    const res = await net.fetch(pathToFileURL(file).toString());
    return new Response(res.body, {
      status: res.status,
      headers: {
        'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
        'content-security-policy': CSP,
        'x-content-type-options': 'nosniff',
        'cross-origin-opener-policy': 'same-origin',
      },
    });
  });
}

function lockDownSession(): void {
  // The camera is opened natively by the SDK in this process, so the window
  // itself needs no permissions at all: deny every request.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
}

function fromOurWindow(event: IpcMainInvokeEvent | IpcMainEvent): boolean {
  const url = event.senderFrame?.url ?? '';
  return url.startsWith(`${ORIGIN}/`);
}

function registerIpc(): void {
  ipcMain.handle(IPC.info, (event): AppInfo | null => {
    if (!fromOurWindow(event)) return null;
    return {
      simulated: SIMULATE,
      demo: DEMO,
      hasApiKey: API_KEY.length > 0,
      platform: process.platform,
      appVersion: app.getVersion(),
      telemetry,
      hideCamera,
    };
  });
  ipcMain.handle(IPC.start, async (event) => {
    if (!fromOurWindow(event)) return { ok: false, error: { code: 1003, message: 'Denied', retryable: false } };
    if (DEMO) return { ok: true };
    return controller.start();
  });
  ipcMain.handle(IPC.stop, async (event) => {
    if (fromOurWindow(event)) await controller.stop('user');
  });
  ipcMain.handle(IPC.telemetry, (event, enabled: unknown) => {
    if (!fromOurWindow(event)) return telemetry;
    telemetry = enabled === true;
    controller.telemetry = telemetry;
    return telemetry;
  });
  ipcMain.handle(IPC.hideCamera, (event, hide: unknown) => {
    if (!fromOurWindow(event)) return hideCamera;
    hideCamera = hide !== false;
    return hideCamera;
  });
  ipcMain.handle(IPC.copy, (event, text: unknown) => {
    if (fromOurWindow(event) && typeof text === 'string' && text.length < 10_000) clipboard.writeText(text);
  });
  ipcMain.on(IPC.simSpike, (event) => {
    if (SIMULATE && fromOurWindow(event)) controller.spike();
  });
}

function createWindow(): void {
  const isMac = process.platform === 'darwin';
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 980,
    minHeight: 700,
    useContentSize: true,
    show: false,
    title: 'Stay Safe Pulse',
    backgroundColor: '#0C1022',
    icon: path.join(ROOT, 'build', 'icon.png'),
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    ...(isMac ? {} : { titleBarOverlay: { color: '#0C1022', symbolColor: '#E8ECF7', height: 56 } }),
    webPreferences: {
      preload: path.join(ROOT, 'dist', 'preload', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.once('ready-to-show', () => win?.show());

  // No measurement while the window is out of sight.
  win.on('minimize', () => void controller.stop('hidden'));
  win.on('hide', () => void controller.stop('hidden'));
  win.on('close', () => void controller.stop('ended'));
  win.on('closed', () => {
    win = null;
  });

  void win.loadURL(`${ORIGIN}/index.html`);
}

let quitting = false;
app.on('before-quit', (event) => {
  if (quitting || !controller.active) return;
  event.preventDefault();
  quitting = true;
  void controller.stop('ended').finally(() => app.quit());
});

app.on('window-all-closed', () => app.quit());

void app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  lockDownSession();
  serveBundle();
  registerIpc();
  powerMonitor.on('suspend', () => void controller.stop('hidden'));
  powerMonitor.on('lock-screen', () => void controller.stop('hidden'));
  createWindow();
});
