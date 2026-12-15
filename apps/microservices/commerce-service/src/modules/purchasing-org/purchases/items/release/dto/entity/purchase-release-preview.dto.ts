export class PurchaseReleaseDraftDto {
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
