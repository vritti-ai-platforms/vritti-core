import { IsBoolean, IsIn, IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { type PurchaseInvoiceMatching, PurchaseInvoiceMatchingValues } from '@/db/schema';

export class SetPurchaseOrderItemControlsDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  itemId: string;

  // How much less than ordered still completes the delivery, in percent
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  underDeliveryTolerancePct?: number;

  // How much more than ordered is accepted, in percent
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999)
  overDeliveryTolerancePct?: number;

  // Any quantity over what is ordered is accepted
  @IsOptional()
  @IsBoolean()
  unlimitedOverDelivery?: boolean;

  // Nothing more is expected of the line
  @IsOptional()
  @IsBoolean()
  deliveryCompleted?: boolean;

  @IsOptional()
  @IsIn(Object.values(PurchaseInvoiceMatchingValues))
  invoiceMatching?: PurchaseInvoiceMatching;

  // No more invoices are expected of the line
  @IsOptional()
  @IsBoolean()
  finalInvoice?: boolean;
}
