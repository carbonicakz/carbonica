// Кошик у localStorage
export interface CartItem {
  key: string;
  title: string;
  details: string[];
  price: number;
  qty: number;
  image: string;
  href: string;
}

const KEY = 'carbonica-cart';
export const CART_EVENT = 'cart:change';

const isItem = (i: any): i is CartItem =>
  typeof i?.key === 'string' && typeof i.title === 'string' && Array.isArray(i.details) && i.price >= 0 && i.qty > 0;

export function getCart(): CartItem[] {
  try {
    const items = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(items)) return [];
    // У кошиках, зібраних раніше, ще лишились артикули
    return items.filter(isItem).map((i) => ({ ...i, details: i.details.filter((d) => !d.startsWith('Артикул:')) }));
  } catch {
    return [];
  }
}

function save(items: CartItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // приватний режим без сховища
  }
  document.dispatchEvent(new Event(CART_EVENT));
}

export function addItem(item: Omit<CartItem, 'qty'>) {
  const items = getCart();
  const same = items.find((i) => i.key === item.key);
  if (same) same.qty++;
  else items.push({ ...item, qty: 1 });
  save(items);
}

export const setQty = (key: string, qty: number) =>
  save(getCart().flatMap((i) => (i.key !== key ? i : qty > 0 ? { ...i, qty } : [])));

export const clearCart = () => save([]);

// Зміни в іншій вкладці
window.addEventListener('storage', (e) => e.key === KEY && document.dispatchEvent(new Event(CART_EVENT)));
