import { AddressDto } from '@vritti/api-sdk/address';
import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsIn, IsNotEmpty, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { type DeliveryShipmentStatus, deliveryShipmentStatusEnum } from '@/db/schema';
import { DamagedOutboundDeliveryPickDto } from './damaged-outbound-delivery-pick.dto';
import { DeliveryPackageLocationDto } from './delivery-package-location.dto';

export class UpdateOutboundDeliveryShipmentStatusDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsIn(deliveryShipmentStatusEnum.enumValues)
  shipmentStatus: DeliveryShipmentStatus;

  // The site's address, which picks the registration a sale handed over is billed under
  @ValidateNested()
  @Type(() => AddressDto)
  siteAddress: AddressDto;

  // The unverified picks to write off as damaged when this change ends the delivery's packing; the rest are freed
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DamagedOutboundDeliveryPickDto)
  damagedPicks?: DamagedOutboundDeliveryPickDto[];

  // Where the packed delivery waits for its courier, when this change ends the packing of a delivery that is shipped
  @IsOptional()
  @IsUUID('7')
  shippingLocationId?: string;

  // The shipping location each package waits in, in place of one shippingLocationId for the whole delivery
  @IsOptional()
  @IsArray()
  @ArrayUnique((entry: DeliveryPackageLocationDto) => entry.packageId)
  @ValidateNested({ each: true })
  @Type(() => DeliveryPackageLocationDto)
  packageLocations?: DeliveryPackageLocationDto[];
}
