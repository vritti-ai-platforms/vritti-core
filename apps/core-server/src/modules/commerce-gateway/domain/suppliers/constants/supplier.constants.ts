// Whether a supplier is another business or a site of ours; mirrors commerce's SupplierKindValues
export const SupplierKindValues = {
  EXTERNAL: 'EXTERNAL',
  INTERNAL: 'INTERNAL',
} as const;

export type SupplierKind = (typeof SupplierKindValues)[keyof typeof SupplierKindValues];
