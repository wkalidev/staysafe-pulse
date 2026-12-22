// Bundles the Electron main process and the sandboxed preload with esbuild.
import { build } from 'esbuild';

const common = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  sourcemap: true,
  logLevel: 'warning',
  // Load the SDK with require() so its CommonJS exports resolve exactly as published.
  supported: { 'dynamic-import': false },
  external: ['electron', '@smartspectra/node-sdk', '@smartspectra/node-sdk/*'],
};

await Promise.all([
  build({ ...common, entryPoints: ['src/main/main.ts'], outfile: 'dist/main/main.cjs' }),
  // A sandboxed preload may only require('electron'), so everything else is inlined.
  build({ ...common, entryPoints: ['src/preload/preload.ts'], outfile: 'dist/preload/preload.cjs' }),
]);
