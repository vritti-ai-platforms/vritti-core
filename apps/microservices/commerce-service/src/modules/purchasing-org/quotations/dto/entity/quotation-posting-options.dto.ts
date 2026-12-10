export const QuotationLineProblemCodeValues = {
  UNIT_NOT_USABLE: 'UNIT_NOT_USABLE',
  SUPPLIER_ITEM_NOT_ALLOWED: 'SUPPLIER_ITEM_NOT_ALLOWED',
  MRP_NOT_RECORDED: 'MRP_NOT_RECORDED',
  PRICE_STARTS_SAME_DAY_EVERY_SITE: 'PRICE_STARTS_SAME_DAY_EVERY_SITE',
  PRICE_STARTS_SAME_DAY_AT_SITES: 'PRICE_STARTS_SAME_DAY_AT_SITES',
} as const;

export type QuotationLineProblemCode =
  (typeof QuotationLineProblemCodeValues)[keyof typeof QuotationLineProblemCodeValues];

export type QuotationLineProblem = { code: QuotationLineProblemCode; message: string; siteIds: string[] };

export type QuotationPostingProblem = {
  lineId: string;
  inventoryItemName: string;
  uomSymbol: string;
  code: QuotationLineProblemCode;
  message: string;
};

export type QuotationPostingTarget = { canPost: boolean; problems: QuotationPostingProblem[] };

export class QuotationPostingOptionsDto {
  everySite: QuotationPostingTarget;
  sites: (QuotationPostingTarget & { siteId: string })[];

  // Builds whether the quotation can be posted to every site and to each of the purchasing organization's sites
  static of(
    everySite: QuotationPostingTarget,
    sites: (QuotationPostingTarget & { siteId: string })[],
  ): QuotationPostingOptionsDto {
    return Object.assign(new QuotationPostingOptionsDto(), { everySite, sites });
  }
}
