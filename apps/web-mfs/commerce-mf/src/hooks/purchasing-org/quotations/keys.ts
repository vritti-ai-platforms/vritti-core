export const PO_QUOTATIONS_KEY = ['commerce', 'po', 'quotations'] as const;
export const PO_QUOTATIONS_TABLE_KEY = [...PO_QUOTATIONS_KEY, 'table'] as const;
export const PO_QUOTATION_KEY = (quotationId: string) => [...PO_QUOTATIONS_KEY, quotationId] as const;
export const PO_QUOTATION_COUNTS_KEY = (quotationId: string) => [...PO_QUOTATION_KEY(quotationId), 'counts'] as const;
export const PO_QUOTATION_POSTING_OPTIONS_KEY = (quotationId: string) =>
  [...PO_QUOTATION_KEY(quotationId), 'posting-options'] as const;
export const PO_QUOTATION_POSTING_CHANGES_TABLE_KEY = (quotationId: string) =>
  [...PO_QUOTATION_KEY(quotationId), 'posting-changes', 'table'] as const;
