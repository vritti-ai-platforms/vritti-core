import { deliveryStep, type OutboundDeliveryStep } from '@domain/outbound-deliveries/outbound-delivery-flow';
import type { Address } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type {
  B2bOrderTerms,
  DeliveryShipmentStatus,
  ExchangeRatio,
  Order,
  OrderItem,
  OrderItemPrice,
  OutboundDeliveryStatus,
  PricingSchemeStepKind,
} from '@/db/schema';
import type { OrderEditLock } from '../../order-editing';
import { type OrderAction, orderActions } from '../../order-flow';
import type { OrderOutboundDeliveryState, OrderTableRow, OrderWithState } from '../../repositories/orders.repository';

// One step of the pricing scheme that priced a line: a price, discount, surcharge or tax with what it was taken of and
// what it came to for the line's whole quantity, or a subtotal
export class OrderItemPriceDto {
  stepNumber: number;
  kind: PricingSchemeStepKind;
  name: string;
  basis: string | null;
  percent: number | null;
  rate: string | null;
  value: string;
  // Shown, but counting for nothing in the line's value: replaced by a later price, left out by an exclusion rule, or
  // kept for information only
  isReplaced: boolean;
  isStatistical: boolean;
  isExcluded: boolean;
  isTax: boolean;

  static from(entity: OrderItemPrice): OrderItemPriceDto {
    const dto = new OrderItemPriceDto();
    dto.stepNumber = entity.stepNumber;
    dto.kind = entity.kind;
    dto.name = entity.name;
    dto.basis = entity.basis === null ? null : entity.basis.toString();
    dto.percent = entity.percent;
    dto.rate = entity.rate === null ? null : entity.rate.toString();
    dto.value = entity.value.toString();
    dto.isReplaced = entity.isReplaced;
    dto.isStatistical = entity.isStatistical;
    dto.isExcluded = entity.isExcluded;
    dto.isTax = entity.isTax;
    return dto;
  }
}

export class OrderItemDto {
  id: string;
  // Built when the order was placed — the offering's name and the variant's facets, as they read then
  name: string;
  code: string | null;
  quantity: number;
  // How many left on its deliveries
  deliveredQuantity: number;
  // How many will not go: cancelled with the order, or left behind when its delivery went short
  cancelledQuantity: number;
  unitPrice: string;
  taxRate: number;
  taxAmount: string;
  subtotal: string;
  total: string;
  notes: string | null;
  // How the pricing scheme arrived at the line's value, in the order it worked the steps out; empty for a line staff
  // priced by hand
  prices: OrderItemPriceDto[];

  static from(entity: OrderItem, prices: OrderItemPrice[]): OrderItemDto {
    const dto = new OrderItemDto();
    dto.id = entity.id;
    dto.name = entity.name;
    dto.code = entity.code ?? null;
    dto.quantity = entity.quantity;
    dto.deliveredQuantity = entity.deliveredQuantity;
    dto.cancelledQuantity = entity.cancelledQuantity;
    dto.unitPrice = entity.unitPrice.toString();
    dto.taxRate = entity.taxRate;
    dto.taxAmount = entity.taxAmount.toString();
    dto.subtotal = entity.subtotal.toString();
    dto.total = entity.total.toString();
    dto.notes = entity.notes ?? null;
    dto.prices = prices.map(OrderItemPriceDto.from);
    return dto;
  }
}

export class OrderDto {
  id: string;
  orderNumber: string;
  type: string;
  channel: string;
  status: string;
  // Where its latest delivery stands; null until it has one
  deliveryStatus: OutboundDeliveryStatus | null;
  // Where that delivery stands with its courier; null when nobody ships it
  shipmentStatus: DeliveryShipmentStatus | null;
  // Empty on a B2B order, whose money is settled on its billing
  paymentStatus: string | null;
  onHold: boolean;
  // Where its latest delivery stands on its way to the customer; null until it has one
  deliveryStep: OutboundDeliveryStep | null;
  // What staff can do to it now
  availableActions: OrderAction[];
  customerName: string | null;
  customerPhone: string | null;
  // Where a delivery order goes, as it read when the order was placed
  shipmentAddress: Address | null;
  subtotal: string;
  taxAmount: string;
  serviceCharge: string;
  deliveryCharge: string;
  discountAmount: string;
  totalAmount: string;
  currencyCode: string;
  // What the order's currency is worth in the currency of its site's legal entity
  exchangeRate: ExchangeRatio;
  // Set when a payment landed on an order that had already been cancelled
  needsReview: boolean;
  placedAt: string;
  createdAt: string;
  updatedAt: string;

  static from(entity: Order & OrderOutboundDeliveryState): OrderDto {
    const dto = new OrderDto();
    dto.id = entity.id;
    dto.orderNumber = entity.orderNumber;
    dto.type = entity.type;
    dto.channel = entity.channel;
    dto.status = entity.status;
    dto.deliveryStatus = entity.deliveryStatus;
    dto.shipmentStatus = entity.shipmentStatus;
    dto.paymentStatus = entity.paymentStatus;
    dto.onHold = entity.onHold;
    dto.deliveryStep =
      entity.deliveryStatus === null
        ? null
        : deliveryStep({ status: entity.deliveryStatus, shipmentStatus: entity.shipmentStatus });
    dto.availableActions = orderActions(entity, entity.shipmentStatus);
    dto.customerName = entity.customerName ?? null;
    dto.customerPhone = entity.customerPhone ?? null;
    dto.shipmentAddress = entity.shipmentAddress ?? null;
    dto.subtotal = entity.subtotal.toString();
    dto.taxAmount = entity.taxAmount.toString();
    dto.serviceCharge = entity.serviceCharge.toString();
    dto.deliveryCharge = entity.deliveryCharge.toString();
    dto.discountAmount = entity.discountAmount.toString();
    dto.totalAmount = entity.totalAmount.toString();
    dto.currencyCode = entity.currencyCode;
    dto.exchangeRate = entity.exchangeRate;
    dto.needsReview = entity.needsReview;
    dto.placedAt = entity.placedAt.toISOString();
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}

export class OrderTableRowDto extends OrderDto {
  packageCount: number;
  // Units ordered across its lines
  itemQuantity: number;
  // Grams across its packages; null until it has packages and every one of them is sealed
  packedWeightGrams: number | null;

  static fromRow(row: OrderTableRow): OrderTableRowDto {
    const dto = new OrderTableRowDto();
    Object.assign(dto, OrderDto.from(row));
    dto.packageCount = row.packageCount;
    dto.itemQuantity = row.itemQuantity;
    dto.packedWeightGrams = row.packedWeightGrams;
    return dto;
  }
}

export class OrderB2bDto {
  purchaseOrderNumber: string;
  invoiceExpected: boolean;

  static from(terms: B2bOrderTerms): OrderB2bDto {
    const dto = new OrderB2bDto();
    dto.purchaseOrderNumber = terms.purchaseOrderNumber;
    dto.invoiceExpected = terms.invoiceExpected;
    return dto;
  }
}

export class OrderDetailDto extends OrderDto {
  notes: string | null;
  holdReason: string | null;
  fulfilledAt: string | null;
  deliveredAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  // True when the customer cancelled it, false when staff did; null on an order nobody cancelled
  cancelledByCustomer: boolean | null;
  partyId: string | null;
  paymentIntentId: string | null;
  // The checkout it was paid through, whose payments the order's payments tab lists
  checkoutId: string | null;
  // What staff recorded as paid towards it by hand
  paidAmount: CurrencyAmountDto;
  // Why staff cannot change its items, or its delivery charge and discount, now; null while they can
  itemsLock: OrderEditLock | null;
  chargesLock: OrderEditLock | null;
  items: OrderItemDto[];
  // What a B2B order supplies: the buying site's PO and whether an invoice follows each delivery; null on a shop order
  b2b: OrderB2bDto | null;

  static fromDetail(
    entity: OrderWithState,
    items: OrderItemDto[],
    locks: { itemsLock: OrderEditLock | null; chargesLock: OrderEditLock | null },
    b2b: OrderB2bDto | null,
  ): OrderDetailDto {
    const dto = new OrderDetailDto();
    Object.assign(dto, OrderDto.from(entity));
    dto.notes = entity.notes ?? null;
    dto.holdReason = entity.holdReason ?? null;
    dto.fulfilledAt = entity.fulfilledAt?.toISOString() ?? null;
    dto.deliveredAt = entity.deliveredAt?.toISOString() ?? null;
    dto.completedAt = entity.completedAt?.toISOString() ?? null;
    dto.cancelledAt = entity.cancelledAt?.toISOString() ?? null;
    dto.cancelledByCustomer = entity.cancelledByCustomer ?? null;
    dto.partyId = entity.partyId ?? null;
    dto.paymentIntentId = entity.paymentIntentId ?? null;
    dto.checkoutId = entity.checkoutId ?? null;
    dto.paidAmount = CurrencyAmountDto.from(entity.paidAmount, entity.currencyCode);
    dto.itemsLock = locks.itemsLock;
    dto.chargesLock = locks.chargesLock;
    dto.items = items;
    dto.b2b = b2b;
    return dto;
  }
}
