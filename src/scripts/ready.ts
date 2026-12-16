// Сторінка «готова», коли прелоадер сховався. Анімації першого екрана чекають на цю подію.
export const READY_EVENT = 'page:ready';

export function onPageReady(cb: () => void) {
  if (document.documentElement.classList.contains('is-ready')) cb();
  else document.addEventListener(READY_EVENT, cb, { once: true });
}
