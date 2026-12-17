import { getCollection, type CollectionEntry } from 'astro:content';

export type Product = CollectionEntry<'products'>;

export const getProducts = async (category?: string) =>
  (await getCollection('products', ({ data }) => !category || data.category.id === category)).sort(
    (a, b) => a.data.order - b.data.order,
  );

export const getCategories = async () =>
  (await getCollection('categories')).sort((a, b) => a.data.order - b.data.order);

export const productPath = (p: Product) => `/catalog/${p.data.category.id}/${p.id}/`;

/** Варіант, вибраний на сторінці товару одразу */
export const defaultVariant = ({ data }: Product) =>
  data.variants.find((v) => v.values.join() === data.defaultVariant?.join()) ?? data.variants[0];

/** Ціна для картки: вибраного варіанта або найнижча, і чи відрізняються ціни */
export function priceRange(product: Product) {
  const { data } = product;
  if (data.defaultVariant) return { min: defaultVariant(product).price, varies: false };
  const prices = data.variants.length ? data.variants.map((v) => v.price) : [data.price];
  return { min: Math.min(...prices), varies: new Set(prices).size > 1 };
}

/** «ЧЕХОЛ ИЗ КАРБОНА — AIRPODS PRO» → «Чехол из карбона — AIRPODS PRO» */
export const sentenceCase = (s: string) =>
  s.replace(/[А-ЯЁ]+/g, (w) => w.toLowerCase()).replace(/^[а-яё]/, (c) => c.toUpperCase());

/** Назва категорії без переносу рядка з картки */
export const oneLine = (s: string) => s.replace(/\s+/g, ' ');
