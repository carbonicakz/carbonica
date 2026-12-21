import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const link = z.object({ label: z.string(), href: z.string() });

// Загальні дані сайту: навігація, контакти, футер
const site = defineCollection({
  loader: file('src/content/site.json'),
  schema: z.object({
    name: z.string(),
    description: z.string(),
    themeColor: z.string(),
    verification: z.record(z.string(), z.string()), // коди Google і Яндекса: ім'я мета-тега → код
    nav: z.array(link),
    catalog: z.array(link),
    preloader: z.object({ image: z.string(), alt: z.string() }),
    phone: link,
    phoneNote: z.string(),
    socials: z.array(link.extend({ icon: z.enum(['instagram', 'whatsapp']) })),
    copyright: z.string(),
    orderWhatsapp: z.string().regex(/^\d+$/), // номер, на який ідуть замовлення й заявки
    turnstileSiteKey: z.string(), // Cloudflare Turnstile, захист форм від ботів; порожньо — без перевірки
    formsEndpoint: z.string().url().or(z.literal('')), // Google Apps Script; порожньо — заявки йдуть у WhatsApp
    currency: z.string(),
    ui: z.object({
      menu: z.string(),
      close: z.string(),
      home: z.string(),
      search: z.record(z.string(), z.string()),
      product: z.record(z.string(), z.string()),
      phone: z.object({ required: z.string(), invalid: z.string() }),
      cart: z.object({ contacts: z.array(z.string()) }).catchall(z.string()),
      order: z.record(z.string(), z.string()),
      notFound: z.object({ title: z.string(), text: z.string(), cta: z.string() }),
    }),
  }),
});

// Секції головної сторінки (id = назва секції)
const home = defineCollection({
  loader: file('src/content/home.json'),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      subtitle: z.string().optional(),
      text: z.array(z.string()).default([]),
      eyebrow: z.string().optional(),
      tags: z.array(z.string()).default([]),
      facts: z
        .array(
          z.object({
            value: z.number(),
            decimals: z.number().default(0),
            prefix: z.string().default(''),
            suffix: z.string().default(''),
            label: z.string(),
          }),
        )
        .default([]),
      cta: link.optional(),
      video: z.string().optional(),
      image: z.union([image(), z.string().url()]).optional(),
      imageAlt: z.string().default(''),
      form: z
        .object({
          fields: z.array(
            z.object({
              name: z.string(),
              label: z.string(),
              type: z.enum(['text', 'tel', 'textarea']),
              required: z.boolean().default(false),
            }),
          ),
          submit: z.string(),
          sent: z.string(),
          consent: z.string(),
          consentLink: link,
        })
        .optional(),
    }),
});

// Категорії товарів (картки на головній)
const categories = defineCollection({
  loader: file('src/content/categories.json'),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(), // для пошуковиків
      href: z.string(),
      icon: image(), // у меню каталогу
      image: image(),
      order: z.number(),
    }),
});

const faq = defineCollection({
  loader: file('src/content/faq.json'),
  schema: z.object({ question: z.string(), answer: z.string(), order: z.number() }),
});

// Внутрішні сторінки: О нас, Оплата и доставка, Технология
const pages = defineCollection({
  loader: file('src/content/pages.json'),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      heading: z.string().optional(),
      description: z.string(),
      text: z.array(z.string()).default([]),
      image: image().optional(),
      imageAlt: z.string().default(''),
      imageMobile: image().optional(), // вертикальний кадр для телефонів
      cover: z.boolean().default(false), // фото на весь блок, поверх — логотип і текст
      blocksTitle: z.string().optional(),
      blocks: z.array(
        z.object({ title: z.string(), text: z.array(z.string()), image: image().optional(), icon: image().optional() }),
      ),
    }),
});

const legal = defineCollection({
  loader: glob({ pattern: '[a-z]*.md', base: 'src/content/legal' }),
  schema: z.object({ title: z.string(), description: z.string() }),
});

// Товари: один файл — один товар, ім'я файлу = адреса сторінки
const products = defineCollection({
  loader: glob({ pattern: '[a-z0-9]*.json', base: 'src/content/products' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      note: z.string().optional(),
      seoDescription: z.string().optional(), // коли початок опису такий самий, як у схожого товару
      category: reference('categories'),
      order: z.number(),
      price: z.number(),
      sku: z.string().optional(),
      images: z.array(image()).min(1),
      hiddenImages: z.array(z.string()).optional(), // приховані фото; щоб повернути — перенести в images
      description: z.array(z.object({ title: z.string().optional(), text: z.string().optional() })),
      options: z.array(
        z.object({ name: z.string(), values: z.array(z.object({ value: z.string(), color: z.string().optional() })) }),
      ),
      // values — у тому ж порядку, що й options; image — номер фото в images
      variants: z.array(
        z.object({ values: z.array(z.string()), price: z.number(), sku: z.string().optional(), image: z.number() }),
      ),
      defaultVariant: z.array(z.string()).optional(), // values варіанта, вибраного одразу; його ціна — на картці
      // Платні доповнення (друк, золочення): price додається до ціни
      extras: z.array(z.object({ name: z.string(), values: z.array(z.object({ label: z.string(), price: z.number() })) })),
      oldPath: z.string().optional(), // адреса на старому сайті, з неї йде переадресація
    }),
});

// Текстури кольорів: id — назва кольору в товарах. Без текстури показується суцільний color
const swatches = defineCollection({
  loader: file('src/content/swatches.json'),
  schema: ({ image }) => z.object({ image: image() }),
});

export const collections = { swatches, site, home, categories, faq, pages, legal, products };
