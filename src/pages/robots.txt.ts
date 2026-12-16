import type { APIContext } from 'astro';
import { url } from '../lib/url';

export const GET = ({ site }: APIContext) =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL(url('/sitemap.xml'), site)}\n`);
