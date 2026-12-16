export const PurchaseReleaseDraftKindValues = {
  PURCHASE_ORDER: 'PURCHASE_ORDER',
  STOCK_TRANSFER: 'STOCK_TRANSFER',
} as const;

export class PurchaseReleaseOrderDraftDto {
  kind: typeof PurchaseReleaseDraftKindValues.PURCHASE_ORDER;
  siteId: string;
  legalEntityId: string;
  supplierId: string;
  supplierName: string;
  purchasingGroupId: string;
  currencyCode: string;
  orderDate: string | null;
  purchaseOrderId: string | null;
  poNumber: string | null;
  isNew: boolean;
  needsRate: boolean;
  itemIds: string[];
}

export class PurchaseReleaseTransferDraftDto {
  kind: typeof PurchaseReleaseDraftKindValues.STOCK_TRANSFER;
  siteId: string;
  supplierId: string;
  supplierName: string;
  supplyingSiteId: string;
  purchasingGroupId: string;
  stockTransferId: string | null;
  transferNumber: string | null;
  isNew: boolean;
  itemIds: string[];
}

export type PurchaseReleaseDraftDto = PurchaseReleaseOrderDraftDto | PurchaseReleaseTransferDraftDto;

export class PurchaseReleaseRateDto {
  currencyCode: string;
  toCurrencyCode: string;
}

export class PurchaseReleaseMissingLegalEntityDto {
  supplierId: string;
  supplierName: string;
  legalEntityId: string;
}

export class PurchaseReleaseBlockerDto {
  itemId: string;
  problems: string[];
  missingLegalEntities: PurchaseReleaseMissingLegalEntityDto[];
}

export class PurchaseReleasePreviewDto {
  drafts: PurchaseReleaseDraftDto[];
  ratesNeeded: PurchaseReleaseRateDto[];
  waitingItemIds: string[];
  blockers: PurchaseReleaseBlockerDto[];
}
