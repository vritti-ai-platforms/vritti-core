import {
  type PurchaseInvoiceMatching,
  PurchaseInvoiceMatchingValues,
} from '@commerce/purchases/constants/purchase-controls.constants';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsNumber, IsOptional, Max, Min } from 'class-validator';

export class SetPurchaseOrderItemControlsDto {
  @ApiPropertyOptional({
    description: 'Percent less than ordered that still completes the delivery',
    minimum: 0,
    maximum: 100,
    type: Number,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  underDeliveryTolerancePct?: number;

  @ApiPropertyOptional({
    description: 'Percent more than ordered that is accepted',
    minimum: 0,
    maximum: 999,
    type: Number,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999)
  overDeliveryTolerancePct?: number;

  @ApiPropertyOptional({ description: 'Whether any quantity over what is ordered is accepted' })
  @IsOptional()
  @IsBoolean()
  unlimitedOverDelivery?: boolean;

  @ApiPropertyOptional({
    description:
      'Whether nothing more is expected of the line; only on a sent order. Goods that still come can be received',
  })
  @IsOptional()
  @IsBoolean()
  deliveryCompleted?: boolean;

  @ApiPropertyOptional({
    description:
      'What its supplier invoice is matched to: the goods received, or the order, so the invoice may come before the goods',
    enum: PurchaseInvoiceMatchingValues,
  })
  @IsOptional()
  @IsIn(Object.values(PurchaseInvoiceMatchingValues))
  invoiceMatching?: PurchaseInvoiceMatching;

  @ApiPropertyOptional({ description: 'Whether no more invoices are expected of the line; only on a sent order' })
  @IsOptional()
  @IsBoolean()
  finalInvoice?: boolean;
}
