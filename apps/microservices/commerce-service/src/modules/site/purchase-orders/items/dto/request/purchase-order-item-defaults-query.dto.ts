import { IsOptional, IsUUID } from 'class-validator';

export class PurchaseOrderItemDefaultsQueryDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  inventoryItemId: string;

  // The unit the line orders in; the supplier's unit at the site when omitted
  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  // The MRP to price the line for; the item's current one in the unit when omitted
  @IsOptional()
  @IsUUID('7')
  mrpId?: string;
}
