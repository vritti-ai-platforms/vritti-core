import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OrderDeliveryInvoiceResponseDto {
  @ApiProperty({ description: 'Customer invoice ID' })
  id: string;

  @ApiProperty({ description: 'Customer invoice number', example: 'IN/2026-27/00012' })
  invoiceNumber: string;
}

export class OrderDeliveryTransportDocumentResponseDto {
  @ApiProperty({ description: 'The kind of document', example: 'E-way bill' })
  name: string;

  @ApiProperty({ description: 'Document number' })
  number: string;

  @ApiProperty({ description: 'Document date' })
  date: string;
}

export class OrderDeliveryResponseDto {
  @ApiProperty({ description: 'Delivery ID' })
  id: string;

  @ApiProperty({ description: 'Delivery number', example: 'DLV-00001' })
  deliveryNumber: string;

  @ApiProperty({ description: 'ISO timestamp when the delivery was handed over' })
  handedOverAt: string;

  @ApiPropertyOptional({ description: 'The courier booking that carried it', nullable: true })
  logisticsShipmentId: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp when the shipping site took it back', nullable: true })
  reversedAt: string | null;

  @ApiPropertyOptional({
    type: OrderDeliveryTransportDocumentResponseDto,
    description: 'The transport document it travelled with',
    nullable: true,
  })
  transportDocument: OrderDeliveryTransportDocumentResponseDto | null;

  @ApiPropertyOptional({
    type: OrderDeliveryInvoiceResponseDto,
    description: 'The customer invoice it was billed on; null when nothing was billed',
    nullable: true,
  })
  invoice: OrderDeliveryInvoiceResponseDto | null;
}
