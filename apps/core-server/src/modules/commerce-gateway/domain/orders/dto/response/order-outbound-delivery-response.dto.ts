import {
  OUTBOUND_DELIVERY_SHIPMENT_STATUSES,
  OUTBOUND_DELIVERY_STATUSES,
  OUTBOUND_DELIVERY_STEPS,
} from '@commerce/outbound-deliveries/outbound-delivery-statuses';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OrderOutboundDeliveryInvoiceResponseDto {
  @ApiProperty({ description: 'Customer invoice ID' })
  id: string;

  @ApiProperty({ description: 'Customer invoice number', example: 'IN/2026-27/00012' })
  invoiceNumber: string;
}

export class OrderOutboundDeliveryTransportDocumentResponseDto {
  @ApiProperty({ description: 'The kind of document', example: 'E-way bill' })
  name: string;

  @ApiProperty({ description: 'Document number' })
  number: string;

  @ApiProperty({ description: 'Document date' })
  date: string;
}

export class OrderOutboundDeliveryResponseDto {
  @ApiProperty({ description: 'Delivery ID' })
  id: string;

  @ApiProperty({ description: 'Delivery number', example: 'DLV-00001' })
  deliveryNumber: string;

  @ApiProperty({ description: 'Where the delivery stands at the site', enum: OUTBOUND_DELIVERY_STATUSES })
  status: string;

  @ApiPropertyOptional({
    description: 'Where it stands with whoever carries it; null when nobody ships it',
    enum: OUTBOUND_DELIVERY_SHIPMENT_STATUSES,
    nullable: true,
  })
  shipmentStatus: string | null;

  @ApiProperty({ description: 'Where it stands on its way, read from both statuses', enum: OUTBOUND_DELIVERY_STEPS })
  step: string;

  @ApiPropertyOptional({
    description: 'ISO timestamp when it left the site; null while it is still there',
    nullable: true,
  })
  goodsIssuedAt: string | null;

  @ApiPropertyOptional({ description: 'The courier booking that carried it', nullable: true })
  logisticsShipmentId: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp when the shipping site took it back', nullable: true })
  reversedAt: string | null;

  @ApiPropertyOptional({
    type: OrderOutboundDeliveryTransportDocumentResponseDto,
    description: 'The transport document it travels with',
    nullable: true,
  })
  transportDocument: OrderOutboundDeliveryTransportDocumentResponseDto | null;

  @ApiPropertyOptional({
    type: OrderOutboundDeliveryInvoiceResponseDto,
    description: 'The customer invoice it was billed on; null until it leaves, and when nothing is billed',
    nullable: true,
  })
  invoice: OrderOutboundDeliveryInvoiceResponseDto | null;
}
