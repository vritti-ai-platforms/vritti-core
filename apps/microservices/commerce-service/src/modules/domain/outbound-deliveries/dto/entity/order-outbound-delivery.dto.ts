import type { DeliveryShipmentStatus, OutboundDeliveryStatus } from '@/db/schema';
import { deliveryStep, type OutboundDeliveryStep } from '../../outbound-delivery-flow';
import type { OrderOutboundDeliveryRow } from '../../repositories/outbound-deliveries.repository';

export class OrderOutboundDeliveryInvoiceDto {
  id: string;
  invoiceNumber: string;
}

// A delivery an order goes or went out on
export class OrderOutboundDeliveryDto {
  id: string;
  deliveryNumber: string;
  status: OutboundDeliveryStatus;
  shipmentStatus: DeliveryShipmentStatus | null;
  step: OutboundDeliveryStep;
  // When it left; null while it is still at the site
  goodsIssuedAt: string | null;
  // Set when a courier carried it
  logisticsShipmentId: string | null;
  // When the shipping site took it back; null while it stands
  reversedAt: string | null;
  // The transport document it travels with, if one
  transportDocument: { name: string; number: string; date: string } | null;
  // The customer invoice it was billed on; null until it leaves, and when nothing is billed
  invoice: OrderOutboundDeliveryInvoiceDto | null;

  static from(row: OrderOutboundDeliveryRow): OrderOutboundDeliveryDto {
    const dto = new OrderOutboundDeliveryDto();
    dto.id = row.id;
    dto.deliveryNumber = row.deliveryNumber;
    dto.status = row.status;
    dto.shipmentStatus = row.shipmentStatus;
    dto.step = deliveryStep(row);
    dto.goodsIssuedAt = row.goodsIssuedAt ? row.goodsIssuedAt.toISOString() : null;
    dto.logisticsShipmentId = row.logisticsShipmentId;
    dto.reversedAt = row.reversedAt ? row.reversedAt.toISOString() : null;
    dto.transportDocument = transportDocumentOf(row);
    dto.invoice = row.invoice;
    return dto;
  }
}

// The transport document a delivery travels with, if one
export function transportDocumentOf(row: {
  transportDocumentName: string | null;
  transportDocumentNumber: string | null;
  transportDocumentDate: string | null;
}): { name: string; number: string; date: string } | null {
  return row.transportDocumentName !== null &&
    row.transportDocumentNumber !== null &&
    row.transportDocumentDate !== null
    ? { name: row.transportDocumentName, number: row.transportDocumentNumber, date: row.transportDocumentDate }
    : null;
}
