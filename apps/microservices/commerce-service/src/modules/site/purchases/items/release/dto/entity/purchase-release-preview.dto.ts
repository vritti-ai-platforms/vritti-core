export class PurchaseReleaseDraftDto {
  supplierId: string;
  supplierName: string;
  currencyCode: string;
  purchaseOrderId: string | null;
  poNumber: string | null;
  isNew: boolean;
  needsRate: boolean;
  itemIds: string[];
}

export class PurchaseReleaseBlockerDto {
  itemId: string;
  problems: string[];
}

export class PurchaseReleasePreviewDto {
  drafts: PurchaseReleaseDraftDto[];
  ratesNeeded: string[];
  waitingItemIds: string[];
  blockers: PurchaseReleaseBlockerDto[];
}
