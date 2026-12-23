/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';

import packageJson from './package.json' with { type: 'json' };

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
  },
  base: process.env.NITRO_APP_BASE_URL,
  plugins: [
    tanstackStart(),
    // react's vite plugin must come after start's vite plugin
    viteReact(),
    tailwindcss(),
    // Under vitest, nitro stops packages in node_modules from loading ("Cannot find module").
    ...(process.env.VITEST
      ? []
      : [
          nitro({
            sourcemap: true,
            plugins: ['./src/server/plugins/validateConfig.ts'],
          }),
        ]),
  ],
  test: {
    exclude: [...configDefaults.exclude, '.claude/**'],
    setupFiles: ['./src/test/setup.ts'],
    unstubEnvs: true,
    restoreMocks: true,
  },
});
