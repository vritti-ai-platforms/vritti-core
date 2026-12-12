export const PACKAGING_TYPES_KEY = ['commerce', 'org', 'packaging-types'] as const;
export const PACKAGING_TYPES_TABLE_KEY = [...PACKAGING_TYPES_KEY, 'table'] as const;
export const PACKAGING_TYPE_KEY = (id: string) => [...PACKAGING_TYPES_KEY, 'detail', id] as const;
export const PACKAGING_TYPE_CARD_OPTIONS_KEY = [...PACKAGING_TYPES_KEY, 'card-options'] as const;
