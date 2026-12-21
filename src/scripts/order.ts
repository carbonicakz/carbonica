// Єдине місце, де заявки відправляються: Google Apps Script (apps-script/), а без formsEndpoint — WhatsApp
import { getToken } from './turnstile';

interface Order {
  type: 'order' | 'custom';
  items?: { title: string; options: string; qty: number; price: number }[];
  total?: number;
}

const field = (form: HTMLFormElement, name: string) =>
  (form.elements.namedItem(name) as HTMLInputElement | RadioNodeList | null)?.value.trim() ?? '';

/** +77071234567; запасний варіант — коли бібліотека телефонів не завантажилась */
function phone(form: HTMLFormElement) {
  const input = form.querySelector<HTMLInputElement>('[data-phone]')!;
  const digits = input.value.replace(/\D/g, '');
  return input.dataset.value || `+${digits.length === 10 ? `7${digits}` : digits.replace(/^8(?=\d{10}$)/, '7')}`;
}

async function post(endpoint: string, payload: object) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // без CORS preflight
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30_000),
  });
  const { ok, error } = await res.json();
  if (!ok) throw new Error(error);
}

/** Вікно з подякою; після закриття фокус повертається туди, де був */
export const showSuccess = () => {
  const dialog = document.querySelector<HTMLDialogElement>('[data-dialog="success"]')!;
  dialog.showModal();
  dialog.querySelector<HTMLElement>('[data-ok]')!.focus();
};

// Коли форму почали заповнювати: надто швидкі заявки скрипт позначає як можливий спам
const started = new WeakMap<HTMLFormElement, number>();
document.addEventListener('focusin', (e) => {
  const form = (e.target as Element).closest('form');
  if (form && !started.has(form)) started.set(form, Date.now());
});

/** Відправляє заявку; text — той самий зміст для WhatsApp. true — заявку прийнято, форму очищено */
export async function submitOrder(form: HTMLFormElement, order: Order, text: string) {
  const { endpoint, whatsapp } = document.body.dataset;
  const link = `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`;
  const status = form.querySelector<HTMLElement>('[data-status]')!;
  const fallback = status.querySelector('a')!;
  const show = (message: 'opened' | 'error' | 'captchaError') => {
    status.querySelector('span')!.textContent = status.dataset[message]!;
    fallback.hidden = message === 'opened';
    status.hidden = false;
  };

  if (!endpoint) {
    const tab = window.open(link, '_blank');
    if (tab) tab.opener = null;
    else location.href = link; // спливне вікно заблоковано
    show('opened');
    return false;
  }

  const button = form.querySelector<HTMLButtonElement>('[type="submit"]')!;
  const label = button.querySelector('span')!;
  const idle = label.textContent;
  button.disabled = true;
  label.textContent = status.dataset.sending!;
  status.hidden = true;
  const filledIn = (Date.now() - (started.get(form) ?? Date.now())) / 1000;
  try {
    const turnstileToken = await getToken(form);
    await post(endpoint, {
      ...order,
      turnstileToken,
      filledIn,
      name: field(form, 'name'),
      phone: phone(form),
      contact: field(form, 'contact'),
      message: field(form, 'message'),
      website: field(form, 'website'),
      page: location.pathname,
    });
    form.reset();
    return true;
  } catch (e) {
    console.warn('Заявку не відправлено:', e);
    fallback.href = link;
    show((e as Error).message === 'captcha' ? 'captchaError' : 'error');
    return false;
  } finally {
    button.disabled = false;
    label.textContent = idle;
  }
}

/** Заповнені поля форми рядками «Підпис: значення»; data-value — номер телефону у форматі +77001234567 */
export const formLines = (form: HTMLFormElement) =>
  [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-label]')]
    .filter((f) => f.value.trim() && (!(f instanceof HTMLInputElement) || f.type !== 'radio' || f.checked))
    .map((f) => `${f.dataset.label}: ${f.dataset.value || f.value.trim()}`);
