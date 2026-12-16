import { getEntry } from 'astro:content';
import { getImage } from 'astro:assets';
import { formatPrice } from '../lib/price';
import { getCategories, getProducts, oneLine, priceRange, productPath } from '../lib/products';
import { url } from '../lib/url';

export async function GET() {
  const { currency, ui } = (await getEntry('site', 'main'))!.data;
  const names = new Map((await getCategories()).map((c) => [c.id, oneLine(c.data.title)]));
  const items = await Promise.all(
    (await getProducts()).map(async (p) => {
      const { min, varies } = priceRange(p);
      return {
        title: p.data.title,
        category: names.get(p.data.category.id),
        price: `${varies ? `${ui.product.from} ` : ''}${formatPrice(min, currency)}`,
        href: url(productPath(p)),
        image: (await getImage({ src: p.data.images[0], width: 160 })).src,
      };
    }),
  );
  return Response.json(items);
}
