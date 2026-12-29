export const LE_IMPORT_CONSIGNMENTS_KEY = ['commerce', 'le', 'import-consignments'] as const;
export const LE_IMPORT_CONSIGNMENTS_TABLE_KEY = [...LE_IMPORT_CONSIGNMENTS_KEY, 'table'] as const;
export const LE_IMPORT_CONSIGNMENT_KEY = (id: string) => [...LE_IMPORT_CONSIGNMENTS_KEY, id] as const;
export const LE_IMPORT_CONSIGNMENT_COUNTS_KEY = (id: string) => [...LE_IMPORT_CONSIGNMENT_KEY(id), 'counts'] as const;
export const LE_IMPORT_CONSIGNMENT_LINES_KEY = (id: string) => [...LE_IMPORT_CONSIGNMENT_KEY(id), 'lines'] as const;
export const LE_IMPORT_WORKINGS_KEY = (id: string) => [...LE_IMPORT_CONSIGNMENT_KEY(id), 'workings'] as const;
export const LE_IMPORT_COSTS_KEY = (id: string) => [...LE_IMPORT_CONSIGNMENT_KEY(id), 'costs'] as const;
export const LE_CUSTOMS_DECLARATIONS_KEY = (id: string) => [...LE_IMPORT_CONSIGNMENT_KEY(id), 'declarations'] as const;
export const LE_IMPORT_CONSIGNMENT_ACTIVITIES_KEY = (id: string) =>
  [...LE_IMPORT_CONSIGNMENT_KEY(id), 'activities'] as const;
