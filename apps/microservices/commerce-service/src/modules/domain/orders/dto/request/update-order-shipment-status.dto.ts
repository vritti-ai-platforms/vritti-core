import { AddressDto } from '@vritti/api-sdk/address';
import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsIn, IsNotEmpty, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { type OrderShipmentStatus, orderShipmentStatusEnum } from '@/db/schema';
import { DamagedOrderPickDto } from './damaged-order-pick.dto';
import { OrderMaterialReturnDto } from './order-material-return.dto';
import { OrderPackageLocationDto } from './order-package-location.dto';

export class UpdateOrderShipmentStatusDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsIn(orderShipmentStatusEnum.enumValues)
  shipmentStatus: OrderShipmentStatus;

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

  // Where the packed order waits for its courier, when this change ends the packing of an order that is shipped
  @IsOptional()
  @IsUUID('7')
  shippingLocationId?: string;

  // The shipping location each package waits in, in place of one shippingLocationId for the whole order
  @IsOptional()
  @IsArray()
  @ArrayUnique((entry: OrderPackageLocationDto) => entry.packageId)
  @ValidateNested({ each: true })
  @Type(() => OrderPackageLocationDto)
  packageLocations?: OrderPackageLocationDto[];

  // Where each package material goes if this change cancels the order; unlisted material goes back to its quant
  @IsOptional()
  @IsArray()
  @ArrayUnique((entry: OrderMaterialReturnDto) => entry.materialId)
  @ValidateNested({ each: true })
  @Type(() => OrderMaterialReturnDto)
  materialReturns?: OrderMaterialReturnDto[];
}
