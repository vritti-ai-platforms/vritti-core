import { IsIn, IsUUID } from 'class-validator';
import { PurchaseOrderStatusValues } from '@/db/schema';

export class UpdatePurchaseOrderStatusDto {
  @IsUUID('7')
  id: string;

  @IsIn([PurchaseOrderStatusValues.CONFIRMED, PurchaseOrderStatusValues.CANCELLED])
  status: typeof PurchaseOrderStatusValues.CONFIRMED | typeof PurchaseOrderStatusValues.CANCELLED;
}
