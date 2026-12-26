import type { Address } from '@vritti/api-sdk/address';
import type { FrozenPriceStep } from '@/db/schema';

export interface PurchaseOrderOrderLineInput {
  purchaseOrderItemId: string;
  inventoryItemId: string;
  // In the item's stock unit
  quantity: number;
  // Per stock unit, in minor units of the order's currency; 0 between sites of one legal entity
  unitPrice: bigint;
  // The product the supplying company's catalog sells the item as, which the line is of and named for
  offeringId: string;
  offeringVariantId: string;
  name: string;
  code: string;
  // The steps of the pricing scheme that priced the line; none when the item is spread over several PO lines priced
  // together
  priceSteps: FrozenPriceStep[];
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
  // The sales organization and channel the supplying site supplies our other sites under
  salesOrganizationId: string;
  distributionChannelId: string;
  lines: PurchaseOrderOrderLineInput[];
}
