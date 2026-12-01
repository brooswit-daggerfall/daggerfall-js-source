import { defineConfig } from 'vite';
import baseConfig from './vite.config.js';

// DFO-87: opt-in, staging-only build. NOT used by `npm run build`, `npm run
// dev`, `npm run preview`, or CI — only by the new `build:staging` script
// below, invoked explicitly with `--config vite.config.staging.js`.
//
// Reuses vite.config.js verbatim (same plugins, same `base`, same
// `cssTarget`/`assetsInlineLimit`/`chunkSizeWarningLimit`/`onLog`) and
// overrides only `build.rollupOptions.input`, replacing the default's 28
// HTML roots with the two that matter for a staging smoke test: the landing
// door and the game itself. `mergeConfig` was deliberately NOT used here —
// it deep-merges nested objects, so merging an `input` override into the
// base config would have ADDED these two keys to the existing 28 rather
// than replacing them. A plain shallow spread is used instead so this
// really does build only `landing` + `main`.
//
// No game data, ARENA2 picker behavior, or runtime code changes: this file
// touches build-time entry selection only.
export default defineConfig({
  ...baseConfig,
  build: {
    ...baseConfig.build,
    rollupOptions: {
      ...baseConfig.build.rollupOptions,
      input: {
        landing: 'index.html',
        main: 'play/index.html',
      },
    },
  },
});
