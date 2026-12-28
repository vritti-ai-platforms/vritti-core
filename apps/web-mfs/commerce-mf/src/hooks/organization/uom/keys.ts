export const UOM_KEY = ['commerce', 'uom'] as const;
export const UOM_LIST_KEY = (measure: string | undefined) => [...UOM_KEY, 'list', measure ?? 'packing'] as const;
