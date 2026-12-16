# CARBONICA — сайт на Astro

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # статична збірка в dist/
```

- Тексти й зображення: `src/content/` (+ `src/assets/`)
- Секції: `src/components/sections/`, дрібні елементи: `src/components/ui/`
- Дизайн-токени: `src/styles/tokens.css`
- Поява при скролі: атрибути `data-reveal` / `data-reveal-stagger` (`src/scripts/reveal.ts`)
- Старі сторінки з Tilda лежать поруч як референс

## Товари

- Один файл у `src/content/products/` — один товар, ім'я файлу — адреса сторінки. Фото: `src/assets/products/<товар>/`.
- `node scripts/import-tilda.mjs` — одноразове перенесення з Tilda, `--force` перезапише файли товарів.

## Заявки

Кошик і форма «Индивидуальный дизайн» надсилають заявки в Google-таблицю й Telegram через Google Apps Script. Налаштування: [apps-script/README.md](apps-script/README.md).

- `formsEndpoint` у `src/content/site.json` — адреса скрипта. Поки порожня, заявки відкриваються у WhatsApp на номер `orderWhatsapp`.
- Якщо скрипт недоступний, клієнт бачить помилку й посилання на WhatsApp із тим самим текстом.
- Спосіб відправки — `src/scripts/order.ts`.

## GitHub Pages

1. Settings → Pages → Source: **GitHub Actions**.
2. Push у `main` збирає й публікує сайт (`.github/workflows/deploy.yml`). Адреса `*.github.io/<repo>` підставляється сама.
3. Власний домен (коли будемо відключати Тільду): Settings → Pages → Custom domain → `carbonica.kz`, налаштувати DNS і запустити workflow ще раз. Адреси сайту (SITE, BASE_PATH) workflow бере з цього налаштування сам.
