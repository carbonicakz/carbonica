/** 40000 → «40 000 ₸» */
export const formatPrice = (value: number, currency = '₸') =>
  `${new Intl.NumberFormat('ru-RU').format(value)} ${currency}`;
