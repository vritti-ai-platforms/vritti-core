import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { FrozenPriceStep, VariantProperty } from '@/db/schema';

export interface CartTableRow {
  id: string;
  organizationId: string;
  salesOrganizationId: string;
  distributionChannelId: string;
  legalEntityId: string;
  selectedSiteId: string | null;
  partyId: string;
  partyName: string;
  checkoutStartedAt: Date | null;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}

// A cart line as the cart holds it: the product, how many, and the site it ships from
export interface CartLineRow {
  id: string;
  cartId: string;
  offeringId: string;
  offeringVariantId: string;
  quantity: number;
  deliveringSiteId: string | null;
  code: string;
  offeringName: string;
  properties: VariantProperty[];
  createdAt: Date;
}

// What the catalog says about a line: where it is listed, whether it may sell, and its price when it has one
// A priced line's figures in minor units: what is charged for its whole quantity, tax included, the tax in it, the
// price per sales unit before tax, and every step of the pricing scheme that led there
export interface CartLineAmounts {
  unitPrice: bigint;
  lineValue: bigint;
  taxValue: bigint;
  steps: FrozenPriceStep[];
}

export type CartLinePrice =
  | { listed: false }
  | { listed: true; catalogListingId: string; isSellable: boolean; amounts: CartLineAmounts | null };

export type CartItemRow = CartLineRow & { price: CartLinePrice };

// Whether a line can be bought: listed, switched on, priced and with a site to ship from
function isAvailable(row: CartItemRow): boolean {
  return row.price.listed && row.price.isSellable && row.price.amounts !== null && row.deliveringSiteId !== null;
}

// A line's figures, when the catalog prices it
function amountsOf(row: CartItemRow): CartLineAmounts | null {
  return row.price.listed ? row.price.amounts : null;
}

export class CartItemDto {
  id: string;
  // Null once the catalog stops carrying it — the line stays, as `isAvailable` explains
  catalogListingId: string | null;
  // What a storefront joins its own product page on
  offeringVariantId: string;
  quantity: number;
  name: string;
  code: string;
  properties: VariantProperty[];
  // The site this line ships from; null when none can supply it yet
  deliveringSiteId: string | null;
  // Null when the catalog has no price for this line
  unitPrice: CurrencyAmountDto | null;
  lineTotal: CurrencyAmountDto | null;
  // Whether this line can still be bought
  isAvailable: boolean;

  static from(row: CartItemRow, currencyCode: string): CartItemDto {
    const dto = new CartItemDto();
    dto.id = row.id;
    dto.catalogListingId = row.price.listed ? row.price.catalogListingId : null;
    dto.offeringVariantId = row.offeringVariantId;
    dto.quantity = row.quantity;
    dto.name = row.offeringName;
    dto.code = row.code;
    dto.properties = row.properties;
    dto.deliveringSiteId = row.deliveringSiteId;

    const amounts = amountsOf(row);
    dto.unitPrice = amounts === null ? null : CurrencyAmountDto.from(amounts.unitPrice, currencyCode);
    dto.lineTotal = amounts === null ? null : CurrencyAmountDto.from(amounts.lineValue, currencyCode);
    dto.isAvailable = isAvailable(row);
    return dto;
  }
}

export class CartDto {
  // The currency the catalog prices in
  currencyCode: string;
  // The store the shopper chose to buy from, when the shop works that way
  selectedSiteId: string | null;
  items: CartItemDto[];
  // The sum of the lines that can actually be bought
  subtotal: CurrencyAmountDto;
  // Quantity summed across available lines, for a cart badge
  itemCount: number;

  static from(currencyCode: string, selectedSiteId: string | null, items: CartItemRow[]): CartDto {
    const dto = new CartDto();
    dto.currencyCode = currencyCode;
    dto.selectedSiteId = selectedSiteId;
    dto.items = items.map((item) => CartItemDto.from(item, currencyCode));

    // Summed from the rows rather than from the DTOs, in minor units
    const available = items.filter((item) => isAvailable(item));
    const total = available.reduce((sum, item) => {
      const amounts = amountsOf(item);
      return amounts === null ? sum : sum + amounts.lineValue;
    }, 0n);
    dto.subtotal = CurrencyAmountDto.from(total, currencyCode);
    dto.itemCount = available.reduce((sum, item) => sum + item.quantity, 0);
    return dto;
  }
}

export class StaffCartItemDto extends CartItemDto {
  // Which cart this line sits in — a person may hold one per sales organization and channel, so an edit names it
  cartId: string;
  salesOrganizationId: string;
  distributionChannelId: string;

  static fromStaffRow(
    row: CartItemRow,
    cart: { salesOrganizationId: string; distributionChannelId: string },
    currencyCode: string,
  ): StaffCartItemDto {
    const dto = Object.assign(new StaffCartItemDto(), CartItemDto.from(row, currencyCode));
    dto.cartId = row.cartId;
    dto.salesOrganizationId = cart.salesOrganizationId;
    dto.distributionChannelId = cart.distributionChannelId;
    return dto;
  }
}

export class CartDetailDto {
  id: string;
  salesOrganizationId: string;
  distributionChannelId: string;
  legalEntityId: string;
  selectedSiteId: string | null;
  partyId: string;
  partyName: string;
  // Set while a payment is in flight, which is what freezes the cart
  checkoutStartedAt: string | null;
  itemCount: number;
  createdAt: string;
  updatedAt: string;

  static from(row: CartTableRow): CartDetailDto {
    const dto = new CartDetailDto();
    dto.id = row.id;
    dto.salesOrganizationId = row.salesOrganizationId;
    dto.distributionChannelId = row.distributionChannelId;
    dto.legalEntityId = row.legalEntityId;
    dto.selectedSiteId = row.selectedSiteId;
    dto.partyId = row.partyId;
    dto.partyName = row.partyName;
    dto.checkoutStartedAt = row.checkoutStartedAt ? row.checkoutStartedAt.toISOString() : null;
    dto.itemCount = Number(row.itemCount);
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
