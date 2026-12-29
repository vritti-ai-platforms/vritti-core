import {
  type PurchaseConfirmation,
  PurchaseConfirmationValues,
  type PurchaseInvoiceMatching,
  PurchaseInvoiceMatchingValues,
  type PurchaseInvoicing,
  PurchaseInvoicingValues,
  type PurchaseOrdering,
  PurchaseOrderingValues,
} from '@commerce/purchases/constants/purchase-controls.constants';
import { ApiProperty } from '@nestjs/swagger';

export class PurchaseLineControlsResponseDto {
  @ApiProperty({ description: 'What the supplier sends before the goods', enum: PurchaseConfirmationValues })
  confirmation: PurchaseConfirmation;

  @ApiProperty({ description: "How the supplier's invoice comes", enum: PurchaseInvoicingValues })
  invoicing: PurchaseInvoicing;
}

export class PurchaseOrderLineControlsResponseDto extends PurchaseLineControlsResponseDto {
  @ApiProperty({
    description:
      'What its supplier invoice is matched to: the goods received, or the order, so the invoice may come before the goods',
    enum: PurchaseInvoiceMatchingValues,
  })
  invoiceMatching: PurchaseInvoiceMatching;

  @ApiProperty({ description: 'Percent less than ordered that still completes the delivery', example: 0 })
  underDeliveryTolerancePct: number;

  @ApiProperty({ description: 'Percent more than ordered that is accepted; 0 when any quantity is', example: 0 })
  overDeliveryTolerancePct: number;

  @ApiProperty({ description: 'Whether any quantity over what is ordered is accepted' })
  unlimitedOverDelivery: boolean;
}

export class PurchaseControlsResponseDto extends PurchaseLineControlsResponseDto {
  @ApiProperty({ description: 'Whether goods may arrive with no order', enum: PurchaseOrderingValues })
  ordering: PurchaseOrdering;
}

export class PurchaseWayResponseDto extends PurchaseControlsResponseDto {
  @ApiProperty({
    description: 'Whether the supplier is one of our own sites, which moves stock and follows none of the three',
  })
  fromOwnSite: boolean;
}
