import {
  type PurchaseConfirmation,
  PurchaseConfirmationValues,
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
