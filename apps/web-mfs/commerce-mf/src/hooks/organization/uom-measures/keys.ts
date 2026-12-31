export const UOM_MEASURES_KEY = ['commerce', 'uom-measures'] as const;
export const UOM_MEASURES_LIST_KEY = [...UOM_MEASURES_KEY, 'list'] as const;
export const UOM_MEASURE_KEY = (key: string | null) => [...UOM_MEASURES_KEY, 'detail', key] as const;
export const UOM_ACTIVITY_KEY = ['commerce', 'uom', 'activity'] as const;
