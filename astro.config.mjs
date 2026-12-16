import { defineConfig } from 'astro/config';

// SITE і BASE_PATH задає GitHub Actions: власний домен або <user>.github.io/<repo>
export default defineConfig({
  site: process.env.SITE || 'https://carbonica.kz',
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'ignore',
});
