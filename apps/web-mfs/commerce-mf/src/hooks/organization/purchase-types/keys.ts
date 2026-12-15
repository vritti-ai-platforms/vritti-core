export const PURCHASE_TYPES_KEY = ['commerce', 'org', 'purchase-types'] as const;
export const OFFERED_PURCHASE_TYPES_KEY = (internalSupplier: boolean) =>
  [...PURCHASE_TYPES_KEY, 'offered', internalSupplier] as const;
