export const UOM_KEY = ['commerce', 'uom'] as const;
export const MEASURE_UNITS_TABLE_KEY = (measure: string) => [...UOM_KEY, 'measure', measure, 'table'] as const;
export const PACKING_UNITS_TABLE_KEY = [...UOM_KEY, 'packing', 'table'] as const;
