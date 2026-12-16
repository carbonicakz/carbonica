// Поле телефону: країна з прапором, маска, перевірка. Бібліотека вантажиться, коли поле з'являється поруч з екраном.
const COUNTRIES = ['kz', 'ru', 'uz', 'kg']; // перші у списку; перша — за замовчуванням

async function enhance(input: HTMLInputElement) {
  const [{ default: intlTelInput }, { default: uiTranslations }] = await Promise.all([
    import('intl-tel-input'),
    import('intl-tel-input/locale/ru'),
  ]);

  // До обробників бібліотеки: лишаємо цифри й прибираємо набране за звичкою «8» або «7» перед кодом
  input.addEventListener('input', () => {
    const { iso2 } = iti.getSelectedCountry() ?? {};
    let value = input.value.replace(/(?!^\+)[^\d\s()-]/g, '');
    const digits = value.replace(/\D/g, '');
    if (!value.startsWith('+') && ((iso2 === 'kz' && digits[0] === '8') || (['kz', 'ru'].includes(iso2!) && /^[78]\d{10}$/.test(digits))))
      value = digits.slice(1);
    if (value !== input.value) input.value = value;
  });

  const iti = intlTelInput(input, {
    initialCountry: COUNTRIES[0] as 'kz',
    countryOrder: COUNTRIES as 'kz'[],
    countryNameLocale: 'ru',
    uiTranslations,
    placeholderNumberPolicy: 'AGGRESSIVE',
    fullscreenParent: input.closest('dialog'),
    loadUtils: () => import('intl-tel-input/utils'),
  });

  const check = () => {
    const invalid = input.value.trim() && iti.isValidNumber() === false;
    input.setCustomValidity(invalid ? input.dataset.invalid! : '');
    input.dataset.value = iti.getNumber() ?? '';
  };
  input.addEventListener('input', check);
  input.addEventListener('countrychange', check);
  input.form?.addEventListener('reset', () => {
    iti.setNumber('');
    iti.setSelectedCountry(COUNTRIES[0] as 'kz');
    check();
  });
  await iti.promise;
  check();
}

const seen = new IntersectionObserver(
  (entries) =>
    entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      seen.unobserve(target);
      enhance(target as HTMLInputElement).catch(() => {}); // без бібліотеки лишається звичайне поле
    }),
  { rootMargin: '600px' },
);

document.querySelectorAll<HTMLInputElement>('[data-phone]').forEach((input) => {
  const error = document.getElementById(`${input.id}-error`)!;
  const show = (text: string) => {
    error.textContent = text;
    input.setAttribute('aria-invalid', String(!!text));
  };
  // Замість підказки браузера — текст під полем
  input.addEventListener('invalid', (e) => {
    e.preventDefault();
    show(input.validity.valueMissing ? input.dataset.required! : input.validationMessage);
    if (input.form?.querySelector(':invalid:not(fieldset)') === input) input.focus();
  });
  input.addEventListener('input', () => show(''));
  input.addEventListener('countrychange', () => show(''));
  seen.observe(input);
});
