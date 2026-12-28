import { Type } from 'class-transformer';
import { IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { InternalSupplySitesDto } from '../../../approval/dto/request/send-purchase-order.dto';

export class PurchaseOrderSupplyCostQueryDto {
  @IsUUID('7')
  id: string;

  // Given when the PO's supplier is one of our sites
  @IsOptional()
  @ValidateNested()
  @Type(() => InternalSupplySitesDto)
  internalSupply?: InternalSupplySitesDto;
}
