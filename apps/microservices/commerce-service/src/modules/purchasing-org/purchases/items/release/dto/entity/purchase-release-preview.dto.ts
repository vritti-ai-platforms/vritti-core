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
  allocationIds: string[];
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
  // The allocation it stops, in an allocation release; null in an item release, which stops the whole item
  allocationId: string | null;
  problems: string[];
  missingLegalEntities: PurchaseReleaseMissingLegalEntityDto[];
}

export class PurchaseReleasePreviewDto {
  drafts: PurchaseReleaseDraftDto[];
  ratesNeeded: PurchaseReleaseRateDto[];
  waitingItemIds: string[];
  waitingAllocationIds: string[];
  blockers: PurchaseReleaseBlockerDto[];
}
