import { AddPurchaseOrderItemDto } from '@domain/purchase-order-items/dto/request/add-purchase-order-item.dto';
import { UpdatePurchaseOrderItemDto } from '@domain/purchase-order-items/dto/request/update-purchase-order-item.dto';
import { Type } from 'class-transformer';
import { IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { InternalSupplySitesDto } from '../../../approval/dto/request/send-purchase-order.dto';

// A new line of a PO; one to one of our sites comes with both sites, which its catalog price is worked out from
export class AddPurchaseOrderLineDto extends AddPurchaseOrderItemDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => InternalSupplySitesDto)
  internalSupply?: InternalSupplySitesDto;
}

export class UpdatePurchaseOrderLineDto extends UpdatePurchaseOrderItemDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => InternalSupplySitesDto)
  internalSupply?: InternalSupplySitesDto;
}

export class RemovePurchaseOrderLineDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  itemId: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => InternalSupplySitesDto)
  internalSupply?: InternalSupplySitesDto;
}
