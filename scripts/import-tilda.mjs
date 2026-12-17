// Імпорт товарів зі старого сайту на Tilda: node scripts/import-tilda.mjs [--force]
// Пише src/content/products/<slug>.json і фото в src/assets/products/<slug>/.
// Без --force наявні товари не чіпає, щоб не затерти ручні правки.
import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SITE = 'https://carbonica.kz';
const CONTENT = 'src/content/products';
const ASSETS = 'src/assets/products';
const force = process.argv.includes('--force');

const exists = (p) => access(p).then(() => true, () => false);

async function get(url) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return res;
    } catch (e) {
      if (i === 4) throw e;
      await new Promise((r) => setTimeout(r, i * 1500));
    }
  }
}

// JSON-об'єкт, що починається одразу після marker
function jsonAfter(text, marker) {
  const at = text.search(marker);
  if (at < 0) throw new Error(`Не знайдено ${marker}`);
  const start = text.indexOf('{', at);
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return JSON.parse(text.slice(start, i + 1));
  }
  throw new Error('JSON не закрито');
}

const list = (v) => (Array.isArray(v) ? v : v && v !== 'null' ? JSON.parse(v) : []);
const price = (v) => Number(String(v).replace(/\s/g, ''));
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', laquo: '«', raquo: '»', mdash: '—', ndash: '–' };
const clean = (s) =>
  s
    .normalize('NFC')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n))
    .replace(/&(\w+);/g, (m, n) => entities[n] ?? m)
    .replace(/[​-‍﻿]|▫️?/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const letters = Object.fromEntries(
  'а-a б-b в-v г-g д-d е-e ё-e ж-zh з-z и-i й-y к-k л-l м-m н-n о-o п-p р-r с-s т-t у-u ф-f х-h ц-ts ч-ch ш-sh щ-sch ъ- ы-y ь- э-e ю-yu я-ya'
    .split(' ')
    .map((p) => p.split('-')),
);
const slugify = (s) =>
  s.toLowerCase().replace(/[а-яё]/g, (c) => letters[c]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Опис: рядок, повністю виділений жирним, стає заголовком блоку; порожній рядок починає новий блок
function parseDescription(html) {
  const blocks = [];
  let current = null;
  for (const line of html.split(/<br\s*\/?>/)) {
    const text = clean(line);
    if (!text) {
      if (current?.text) current = null;
      continue;
    }
    const isTitle = /<strong>/.test(line) && !clean(line.replace(/<strong>.*?<\/strong>/g, ''));
    if (isTitle || !current) {
      current = isTitle ? { title: text.replace(/:$/, ''), text: '' } : { text };
      blocks.push(current);
    } else current.text += (current.text ? '\n' : '') + text;
  }
  return blocks.map(({ title, text }) => ({ ...(title && { title }), ...(text && { text }) }));
}

// Порядок карток — як у збережених сторінках каталогу
const order = new Map();
for (const f of (await readdir('.')).filter((f) => f.endsWith('CARBONICA.html'))) {
  const ids = [...(await readFile(f, 'utf8')).matchAll(/data-product-gen-uid="(\d+)" [^>]*data-product-url="[^"]*\/catalog\/(\w+)\//g)];
  ids.forEach(([, id], i) => order.has(id) || order.set(id, i + 1));
}

async function importProduct(url) {
  const html = await (await get(url)).text();
  const p = jsonAfter(html, /var product\s*=\s*\{/);
  const category = url.match(/\/catalog\/(\w+)\//)[1];
  const title = clean(p.title);
  const slug = slugify(title);
  const file = path.join(CONTENT, `${slug}.json`);
  if (!force && (await exists(file))) return console.log('=', slug);

  const colors = new Map([...html.matchAll(/"color":"(#\w+)","value":"([^"]+)"/g)].map(([, c, v]) => [JSON.parse(`"${v}"`), c]));
  const editions = list(p.editions);
  const urls = [...new Set([...list(p.gallery).map((g) => g.img), ...editions.map((e) => e.img)].filter(Boolean))];

  const dir = path.join(ASSETS, slug);
  await mkdir(dir, { recursive: true });
  const images = [];
  for (const [i, src] of urls.entries()) {
    const ext = path.extname(new URL(src).pathname).toLowerCase().replace('.jpeg', '.jpg');
    const name = `${String(i + 1).padStart(2, '0')}${ext}`;
    const target = path.join(dir, name);
    if (!(await exists(target))) await writeFile(target, Buffer.from(await (await get(src)).arrayBuffer()));
    images.push(`../../assets/products/${slug}/${name}`);
  }

  const options = list(p.json_options)
    .map((o) => ({ name: o.title, values: o.values.filter(Boolean), color: o.params?.hasColor }))
    .filter((o) => o.values.length)
    .map((o) => ({
      name: o.name,
      values: o.values.map((value) => ({ value, ...(o.color && colors.has(value) && { color: colors.get(value) }) })),
    }));

  const data = {
    title,
    ...(p.descr && { note: clean(p.descr) }),
    category,
    order: order.get(String(p.uid)) ?? p.sort,
    price: price(p.price),
    ...(editions[0]?.sku && { sku: editions[0].sku }),
    images,
    description: parseDescription(p.text ?? ''),
    options,
    variants: options.length
      ? editions.map((e) => ({
          values: options.map((o) => e[o.name]),
          price: price(e.price),
          ...(e.sku && { sku: e.sku }),
          image: Math.max(0, urls.indexOf(e.img)),
        }))
      : [],
    extras: list(p.properties).map((x) => ({
      name: x.title,
      values: x.values.split('\n').map((v) => {
        const [label, add] = v.split('=');
        return { label: clean(label), price: Number(add ?? 0) };
      }),
    })),
    oldPath: new URL(url).pathname.split('/').pop(),
  };
  // Фото, замінені вручну (є hiddenImages), не повертаємо до старих навіть із --force
  const old = (await exists(file)) && JSON.parse(await readFile(file, 'utf8'));
  if (old?.hiddenImages) Object.assign(data, { images: old.images, hiddenImages: old.hiddenImages });
  for (const key of ['seoDescription', 'defaultVariant']) if (old?.[key]) data[key] = old[key];
  await writeFile(file, JSON.stringify(data, null, 2) + '\n');
  console.log('+', slug, images.length, 'фото');
}

await mkdir(CONTENT, { recursive: true });
const sitemap = await (await get(`${SITE}/sitemap-store.xml`)).text();
for (const [, url] of sitemap.matchAll(/<loc>([^<]+)/g)) await importProduct(url);

// Іконки меню (блок t966) і текстури кольорів (CSS у HTML-блоці) — зі сторінки категорії
async function download(src, target) {
  if (force || !(await exists(target))) await writeFile(target, Buffer.from(await (await get(src)).arrayBuffer()));
}
const page = await (await get(`${SITE}/catalog/cases`)).text();

await mkdir('src/assets/icons/categories', { recursive: true });
for (const [, id, src] of page.matchAll(/class="t966__menu-link"\s+href="\/catalog\/(\w+)".*?data-original="([^"]+\.svg)"/gs))
  await download(src, `src/assets/icons/categories/${id}.svg`);

await mkdir('src/assets/swatches', { recursive: true });
const swatches = [];
for (const [, value, src] of page.matchAll(/option-input_color\[value="([^"]+)"\]\+div\s*\{\s*background-image:\s*url\(['"]?([^'")]+)/g)) {
  const name = `${slugify(value)}${path.extname(new URL(src).pathname)}`;
  try {
    await download(src, `src/assets/swatches/${name}`);
    swatches.push({ id: value, image: `../assets/swatches/${name}` });
  } catch (e) {
    console.warn('!', value, e.message);
  }
}
await writeFile('src/content/swatches.json', JSON.stringify(swatches, null, 2) + '\n');
console.log('Текстур:', swatches.length);
