// Cloudflare Turnstile: перевірка, що форму надсилає людина. Без turnstileSiteKey вимкнено
const API = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const sitekey = document.body.dataset.turnstile;

let loading: Promise<any> | undefined;
const load = () =>
  (loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = API;
    script.onload = () => resolve((window as any).turnstile);
    script.onerror = () => {
      loading = undefined;
      script.remove();
      reject(new Error('captcha'));
    };
    document.head.append(script);
  }));

// Завантажуємо заздалегідь, щойно людина торкнулась форми
if (sitekey)
  document.addEventListener('focusin', (e) => {
    if ((e.target as Element).closest('form')?.querySelector('[data-captcha]')) load().catch(() => {});
  });

/** Одноразовий токен; віджет видно, лише коли Cloudflare просить щось натиснути */
export async function getToken(form: HTMLFormElement): Promise<string | undefined> {
  if (!sitekey) return;
  const box = form.querySelector<HTMLElement>('[data-captcha]')!;
  const turnstile = await load();
  const mount = document.createElement('div');
  box.replaceChildren(mount);
  let id: string | undefined;
  let timer = 0;
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () => reject(new Error('captcha'));
      timer = window.setTimeout(fail, 120_000);
      id = turnstile.render(mount, {
        sitekey,
        theme: 'dark',
        language: 'ru',
        size: form.clientWidth < 300 ? 'compact' : 'normal',
        appearance: 'interaction-only',
        callback: resolve,
        'before-interactive-callback': () => box.scrollIntoView({ block: 'nearest' }),
        'error-callback': () => (fail(), true),
        'timeout-callback': fail,
        'unsupported-callback': fail,
      });
    });
  } finally {
    clearTimeout(timer);
    if (id) turnstile.remove(id);
    box.replaceChildren();
  }
}
