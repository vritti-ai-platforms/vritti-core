import { AddressDto } from '@vritti/api-sdk/address';
import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsIn, IsNotEmpty, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { type OrderStatus, orderStatusEnum } from '@/db/schema';
import { DamagedOrderPickDto } from './damaged-order-pick.dto';
import { OrderMaterialReturnDto } from './order-material-return.dto';

export class UpdateOrderStatusDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsIn(orderStatusEnum.enumValues)
  status: OrderStatus;

  // The site's address, which picks the registration an order handed over is billed under
  @ValidateNested()
  @Type(() => AddressDto)
  siteAddress: AddressDto;

  // The unverified picks to write off as damaged when this change ends the order's packing; the rest are freed
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DamagedOrderPickDto)
  damagedPicks?: DamagedOrderPickDto[];

  // Where each package material goes if this change cancels the order; unlisted material goes back to its quant
  @IsOptional()
  @IsArray()
  @ArrayUnique((entry: OrderMaterialReturnDto) => entry.materialId)
  @ValidateNested({ each: true })
  @Type(() => OrderMaterialReturnDto)
  materialReturns?: OrderMaterialReturnDto[];
}
