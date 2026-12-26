import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './src/index.js' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'dance-nissim-comments',
    entrypoint,
    compatibilityDate: '2026-12-01',
    env: {
      DB: bindings.d1({ name: 'dance-nissim-comments' }),
      ADMIN_KEY: bindings.secret(),
    },
  },
});
