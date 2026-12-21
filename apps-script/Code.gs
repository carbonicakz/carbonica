/**
 * CARBONICA — приймання заявок із сайту.
 * Прив'язаний до Google-таблиці (Розширення → Apps Script).
 * Script Properties (Налаштування проєкту → Властивості скрипта):
 *   TG_TOKEN   — токен бота від @BotFather
 *   TG_CHAT_ID — chat_id (особистий, групи або каналу; через кому, якщо кілька)
 *   TURNSTILE_SECRET — секретний ключ Cloudflare Turnstile; поки його немає, заявки приймаються без перевірки
 */

const SHEETS = {
  order: 'Заказы',
  custom: 'Индивидуальный дизайн',
};

const HEADERS = {
  order: ['Дата', 'Имя', 'Телефон', 'Связь', 'Товары', 'Сумма, ₸', 'Комментарий', 'Страница'],
  custom: ['Дата', 'Имя', 'Телефон', 'Пожелания', 'Страница'],
};

const MAX_LEN = 2000;

function doPost(e) {
  try {
    const data = parseBody_(e);
    if (data.website) return json_({ ok: true }); // honeypot: боти заповнюють приховане поле

    const type = data.type === 'order' ? 'order' : 'custom';
    const name = clean_(data.name);
    const phone = clean_(data.phone);
    if (!name || !/^\+\d{7,15}$/.test(phone)) return json_({ ok: false, error: 'invalid' });

    if (!isHuman_(data.turnstileToken)) return json_({ ok: false, error: 'captcha' });

    const now = new Date();
    let row, text;

    if (type === 'order') {
      const items = Array.isArray(data.items) ? data.items.slice(0, 50) : [];
      const itemsText = items.map(function (it, i) {
        const opts = clean_(it.options);
        return (i + 1) + '. ' + clean_(it.title) + (opts ? ' (' + opts + ')' : '') +
          ' × ' + (Number(it.qty) || 1) + ' — ' + fmt_(Number(it.price) * (Number(it.qty) || 1)) + ' ₸';
      }).join('\n');
      const total = Number(data.total) || 0;
      row = [now, name, phone, clean_(data.contact), itemsText, total, clean_(data.comment), clean_(data.page)];
      text =
        '🛒 <b>Новый заказ</b>\n\n' +
        '<b>Имя:</b> ' + esc_(name) + '\n' +
        '<b>Телефон:</b> ' + esc_(phone) + '\n' +
        (data.contact ? '<b>Связь:</b> ' + esc_(clean_(data.contact)) + '\n' : '') +
        '\n' + esc_(itemsText.slice(0, 2500)) + '\n\n' +
        '<b>Итого:</b> ' + fmt_(total) + ' ₸' +
        (data.comment ? '\n\n<b>Комментарий:</b> ' + esc_(clean_(data.comment)) : '');
    } else {
      row = [now, name, phone, clean_(data.message), clean_(data.page)];
      text =
        '🎨 <b>Заявка: индивидуальный дизайн</b>\n\n' +
        '<b>Имя:</b> ' + esc_(name) + '\n' +
        '<b>Телефон:</b> ' + esc_(phone) +
        (data.message ? '\n\n<b>Пожелания:</b> ' + esc_(clean_(data.message)) : '');
    }

    if (looksLikeSpam_(data)) text = '⚠️ <b>Возможно, спам</b>\n\n' + text;

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      sheet_(type).appendRow(row.map(cell_));
    } finally {
      lock.releaseLock();
    }

    text += '\n\n📞 <a href="https://wa.me/' + phone.replace('+', '') + '">Написать в WhatsApp</a>';
    try {
      sendTelegram_(text);
    } catch (err) {
      console.error(err); // заявка вже в таблиці, тож для клієнта це успіх
    }

    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'server' });
  }
}

function doGet() {
  return json_({ ok: true, service: 'carbonica-forms' });
}

/* ---------- helpers ---------- */

function parseBody_(e) {
  if (e && e.postData && e.postData.contents) {
    try { return JSON.parse(e.postData.contents); } catch (_) { /* form-urlencoded */ }
  }
  return (e && e.parameter) || {};
}

// Перевірка Cloudflare Turnstile: без дійсного токена заявка не приймається
function isHuman_(token) {
  const secret = PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET');
  if (!secret) return true;
  if (!token) return false;
  const res = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'post',
    payload: { secret: secret.trim(), response: String(token) },
    muteHttpExceptions: true,
  });
  const result = JSON.parse(res.getContentText());
  if (!result.success) console.warn('Turnstile: ' + (result['error-codes'] || []).join(', '));
  return result.success === true;
}

// Лише позначка в Telegram: шаблон «напишите в макс или ватсап» або форму заповнено швидше ніж за 3 с
function looksLikeSpam_(data) {
  const text = clean_(data.message) + ' ' + clean_(data.comment);
  return /(^|[^а-яё])в\s+(макс|max)([^а-яёa-z]|$)/i.test(text) ||
    (typeof data.filledIn === 'number' && data.filledIn < 3);
}

function sheet_(type) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEETS[type]);
  if (!sh) {
    sh = ss.insertSheet(SHEETS[type]);
    sh.appendRow(HEADERS[type]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS[type].length).setFontWeight('bold');
  }
  return sh;
}

function sendTelegram_(text) {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('TG_TOKEN');
  const chats = (props.getProperty('TG_CHAT_ID') || '').split(',').map(function (s) { return s.trim(); }).filter(String);
  if (!token || !chats.length) return;
  chats.forEach(function (chatId) {
    const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ chat_id: chatId, text: text, parse_mode: 'HTML', disable_web_page_preview: true }),
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() !== 200) console.error('Telegram ' + chatId + ': ' + res.getContentText());
  });
}

function clean_(v) {
  return String(v == null ? '' : v).trim().slice(0, MAX_LEN);
}

// Апостроф: таблиця збереже текст як є — без формул і з «+» на початку номера
function cell_(v) {
  if (typeof v !== 'string') return v;
  return (/^[=+\-@]/.test(v) ? "'" : '') + v.slice(0, 45000);
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function fmt_(n) {
  return (Number(n) || 0).toLocaleString('ru-RU').replace(/,/g, ' ');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Запусти один раз вручну, щоб перевірити бота і дати дозволи. */
function testTelegram() {
  sendTelegram_('✅ CARBONICA: бот подключен');
}
