import type { Address } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type DeliveryShipmentStatus,
  type OutboundDelivery,
  type OutboundDeliveryKind,
  type OutboundDeliveryStatus,
  OutboundDeliveryStatusValues as Status,
} from '@/db/schema';
import {
  deliveryActions,
  deliveryStep,
  type OutboundDeliveryAction,
  type OutboundDeliveryStep,
} from '../../outbound-delivery-flow';
import type {
  OutboundDeliveryItemRow,
  OutboundDeliverySaleOrder,
  OutboundDeliveryTableRow,
} from '../../repositories/outbound-deliveries.repository';
import { transportDocumentOf } from './order-outbound-delivery.dto';

export class OutboundDeliveryDto {
  id: string;
  deliveryNumber: string;
  kind: OutboundDeliveryKind;
  status: OutboundDeliveryStatus;
  // Null for one nobody ships, handed over at the counter
  shipmentStatus: DeliveryShipmentStatus | null;
  onHold: boolean;
  holdReason: string | null;
  // Where it stands on its way, read from its status and shipment status together
  step: OutboundDeliveryStep;
  // What staff can do to it now
  availableActions: OutboundDeliveryAction[];
  // Whoever receives it: the customer's party, or the buying legal entity's for one of our sites
  partyId: string | null;
  // The site of ours it goes to; null on a sale
  receivingSiteId: string | null;
  shipToName: string | null;
  shipToPhone: string | null;
  shipToAddress: Address | null;
  // When it left; null while it is still at the site
  goodsIssuedAt: string | null;
  logisticsShipmentId: string | null;
  reversedAt: string | null;
  transportDocument: { name: string; number: string; date: string } | null;
  createdAt: string;
  updatedAt: string;

  static from(entity: OutboundDelivery): OutboundDeliveryDto {
    const dto = new OutboundDeliveryDto();
    dto.id = entity.id;
    dto.deliveryNumber = entity.deliveryNumber;
    dto.kind = entity.kind;
    dto.status = entity.status;
    dto.shipmentStatus = entity.shipmentStatus;
    dto.onHold = entity.onHold;
    dto.holdReason = entity.holdReason;
    dto.step = deliveryStep(entity);
    dto.availableActions = deliveryActions(entity);
    dto.partyId = entity.partyId;
    dto.receivingSiteId = entity.receivingSiteId;
    dto.shipToName = entity.shipToName;
    dto.shipToPhone = entity.shipToPhone;
    dto.shipToAddress = entity.shipToAddress;
    dto.goodsIssuedAt = entity.goodsIssuedAt ? entity.goodsIssuedAt.toISOString() : null;
    dto.logisticsShipmentId = entity.logisticsShipmentId;
    dto.reversedAt = entity.reversedAt ? entity.reversedAt.toISOString() : null;
    dto.transportDocument = transportDocumentOf(entity);
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}

export class OutboundDeliveryTableRowDto extends OutboundDeliveryDto {
  itemCount: number;
  packageCount: number;
  // Grams across its packages; null until it has packages and every one of them is sealed
  packedWeightGrams: number | null;
  // The order or PO numbers it carries
  sourceNumbers: string[];

  static fromRow(row: OutboundDeliveryTableRow): OutboundDeliveryTableRowDto {
    const dto = new OutboundDeliveryTableRowDto();
    Object.assign(dto, OutboundDeliveryDto.from(row));
    dto.itemCount = row.itemCount;
    dto.packageCount = row.packageCount;
    dto.packedWeightGrams = row.packedWeightGrams;
    dto.sourceNumbers = row.sourceNumbers;
    return dto;
  }
}

// One line of a delivery: what it carries for an order line or a PO line
export class OutboundDeliveryItemDto {
  id: string;
  name: string;
  code: string | null;
  // In the order line's unit for a sale, in the item's stock unit for one of our sites
  quantity: number;
  // How many have stock set aside
  allocatedQuantity: number;
  // How many are packed to go
  fulfilledQuantity: number;
  orderItemId: string | null;
  purchaseOrderItemId: string | null;
  // The order or PO the line is for
  orderId: string | null;
  orderNumber: string | null;
  purchaseOrderId: string | null;
  poNumber: string | null;

  static from(row: OutboundDeliveryItemRow): OutboundDeliveryItemDto {
    const dto = new OutboundDeliveryItemDto();
    dto.id = row.id;
    dto.name = row.name;
    dto.code = row.code;
    dto.quantity = row.quantity;
    dto.allocatedQuantity = row.allocatedQuantity;
    dto.fulfilledQuantity = row.fulfilledQuantity;
    dto.orderItemId = row.orderItemId;
    dto.purchaseOrderItemId = row.purchaseOrderItemId;
    dto.orderId = row.orderId;
    dto.orderNumber = row.orderNumber;
    dto.purchaseOrderId = row.purchaseOrderId;
    dto.poNumber = row.poNumber;
    return dto;
  }
}

// The order a sale's delivery carries: what its courier collects and what its screens show of it
export class OutboundDeliverySaleDto {
  orderId: string;
  orderNumber: string;
  channel: string;
  paymentStatus: string | null;
  total: CurrencyAmountDto;
  needsReview: boolean;

  static from(order: OutboundDeliverySaleOrder): OutboundDeliverySaleDto {
    const dto = new OutboundDeliverySaleDto();
    dto.orderId = order.orderId;
    dto.orderNumber = order.orderNumber;
    dto.channel = order.channel;
    dto.paymentStatus = order.paymentStatus;
    dto.total = CurrencyAmountDto.from(order.totalAmount, order.currencyCode);
    dto.needsReview = order.needsReview;
    return dto;
  }
}

export class OutboundDeliveryDetailDto extends OutboundDeliveryDto {
  items: OutboundDeliveryItemDto[];
  // The order a sale carries; null on a delivery to one of our sites
  sale: OutboundDeliverySaleDto | null;

  static fromDetail(
    entity: OutboundDelivery,
    items: OutboundDeliveryItemRow[],
    sale: OutboundDeliverySaleOrder | undefined,
  ): OutboundDeliveryDetailDto {
    const dto = new OutboundDeliveryDetailDto();
    Object.assign(dto, OutboundDeliveryDto.from(entity));
    dto.items = items.map(OutboundDeliveryItemDto.from);
    dto.sale = sale ? OutboundDeliverySaleDto.from(sale) : null;
    return dto;
  }
}

// How many of the site's deliveries stand on each status, one per tab
export class OutboundDeliveryCountsDto {
  waiting: number;
  packing: number;
  readyForPickup: number;
  shipped: number;

  static from(rows: { status: OutboundDeliveryStatus; count: number }[]): OutboundDeliveryCountsDto {
    const countOf = (...statuses: OutboundDeliveryStatus[]) =>
      rows.filter((row) => statuses.includes(row.status)).reduce((sum, row) => sum + row.count, 0);
    const dto = new OutboundDeliveryCountsDto();
    dto.waiting = countOf(Status.WAITING);
    dto.packing = countOf(Status.PACKING);
    dto.readyForPickup = countOf(Status.PACKED, Status.READY_FOR_PICKUP);
    dto.shipped = countOf(Status.SHIPPED);
    return dto;
  }
}
