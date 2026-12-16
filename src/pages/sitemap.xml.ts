import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';
import { getCategories, getProducts, productPath } from '../lib/products';
import { url } from '../lib/url';

export async function GET({ site }: APIContext) {
  const paths = [
    '/',
    ...(await getCategories()).map((c) => c.data.href),
    ...(await getProducts()).map(productPath),
    ...(await getCollection('pages')).map((p) => `/${p.id}/`),
    '/policy/',
  ];
  const urls = paths.map((p) => `<url><loc>${new URL(url(p), site)}</loc></url>`).join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
}
