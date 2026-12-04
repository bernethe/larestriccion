// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

import sitemap from '@astrojs/sitemap';
import serviceWorker from './integraciones/service-worker.mjs';

// https://astro.build/config
export default defineConfig({
  site: 'https://larestriccion.com',
  integrations: [react(), sitemap(), serviceWorker()],

  vite: {
    plugins: [tailwindcss()]
  }
});