export const PRICING_KEY = ['commerce', 'pricing'] as const;
export const PRICE_EXCLUSION_GROUPS_TABLE_KEY = [...PRICING_KEY, 'exclusion-groups', 'table'] as const;
export const PRICE_LISTS_TABLE_KEY = [...PRICING_KEY, 'price-lists', 'table'] as const;
export const PRICE_SEARCH_SEQUENCES_TABLE_KEY = [...PRICING_KEY, 'search-sequences', 'table'] as const;
export const PRICE_ELEMENTS_TABLE_KEY = [...PRICING_KEY, 'elements', 'table'] as const;
export const PRICING_SCHEMES_TABLE_KEY = [...PRICING_KEY, 'schemes', 'table'] as const;
