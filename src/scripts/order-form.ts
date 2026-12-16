import { formLines, showSuccess, submitOrder } from './order';

document.querySelectorAll<HTMLFormElement>('[data-order-form]').forEach((form) =>
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = [form.dataset.intro, '', ...formLines(form)].join('\n');
    if (!(await submitOrder(form, { type: 'custom' }, text))) return;
    form.querySelector<HTMLElement>('[type="submit"]')!.focus({ preventScroll: true });
    showSuccess();
  }),
);
