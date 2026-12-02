import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

export default defineConfig({
  site: 'https://desa.web-jatirejoyoso.workers.dev',
  output: 'static',
  session: false,
  adapter: cloudflare({ imageService: 'passthrough' }),
});
