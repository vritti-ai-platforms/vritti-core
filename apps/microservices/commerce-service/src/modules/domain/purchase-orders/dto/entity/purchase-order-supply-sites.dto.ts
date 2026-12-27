export class PurchaseOrderSupplySitesDto {
  siteId: string;
  // The site that supplies the PO when its supplier is one of our sites
  supplyingSiteId: string | null;
  currencyCode: string;
}
