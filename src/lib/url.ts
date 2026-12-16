const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Додає base до внутрішніх адрес (/catalog/…), зовнішні не чіпає. */
export const url = (path: string) => (/^\/(?!\/)/.test(path) ? base + path : path);
