import type { Address } from '@vritti/api-sdk/address';

export interface PurchaseOrderOrderLineInput {
  purchaseOrderItemId: string;
  inventoryItemId: string;
  // In the item's stock unit
  quantity: number;
  // Per stock unit, in minor units of the order's currency; 0 between sites of one legal entity
  unitPrice: bigint;
}

// The order a site of ours places for another site's PO it supplies: the PO, the buying legal entity's party, the
// receiving site named and addressed as the goods go to it, and what it orders
export interface PurchaseOrderOrderInput {
  purchaseOrderId: string;
  poNumber: string;
  partyId: string;
  receivingSiteName: string;
  receivingAddress: Address;
  currencyCode: string;
  lines: PurchaseOrderOrderLineInput[];
}
