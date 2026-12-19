import type { OrderDeliveryRow } from '../../repositories/order-deliveries.repository';

export class OrderDeliveryInvoiceDto {
  id: string;
  invoiceNumber: string;
}

export class OrderDeliveryDto {
  id: string;
  deliveryNumber: string;
  handedOverAt: string;
  // Set when a courier carried it
  logisticsShipmentId: string | null;
  // When the shipping site took it back; null while it stands
  reversedAt: string | null;
  // The transport document it travelled with, if one
  transportDocument: { name: string; number: string; date: string } | null;
  // The customer invoice it was billed on; null when nothing was billed (a transfer within one registration)
  invoice: OrderDeliveryInvoiceDto | null;

  static from(row: OrderDeliveryRow): OrderDeliveryDto {
    const dto = new OrderDeliveryDto();
    dto.id = row.id;
    dto.deliveryNumber = row.deliveryNumber;
    dto.handedOverAt = row.handedOverAt.toISOString();
    dto.logisticsShipmentId = row.logisticsShipmentId;
    dto.reversedAt = row.reversedAt ? row.reversedAt.toISOString() : null;
    dto.transportDocument =
      row.transportDocumentName !== null && row.transportDocumentNumber !== null && row.transportDocumentDate !== null
        ? { name: row.transportDocumentName, number: row.transportDocumentNumber, date: row.transportDocumentDate }
        : null;
    dto.invoice = row.invoice;
    return dto;
  }
}
