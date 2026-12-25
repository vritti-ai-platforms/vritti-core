export const SO_CARTS_KEY = ['commerce', 'so', 'carts'] as const;
export const SO_CARTS_TABLE_KEY = [...SO_CARTS_KEY, 'table'] as const;
export const SO_CART_KEY = (id: string) => [...SO_CARTS_KEY, id] as const;
export const SO_CART_COUNTS_KEY = (id: string) => [...SO_CART_KEY(id), 'counts'] as const;
export const SO_CART_LINES_KEY = (id: string) => [...SO_CART_KEY(id), 'items'] as const;
export const SO_CART_LINES_TABLE_KEY = (id: string) => [...SO_CART_LINES_KEY(id), 'table'] as const;
