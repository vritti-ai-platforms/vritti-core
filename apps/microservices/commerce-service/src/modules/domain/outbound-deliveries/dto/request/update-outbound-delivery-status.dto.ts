import { AddressDto } from '@vritti/api-sdk/address';
import { Type } from 'class-transformer';
import { IsArray, IsIn, IsNotEmpty, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { type OutboundDeliveryStatus, outboundDeliveryStatusEnum } from '@/db/schema';
import { DamagedOutboundDeliveryPickDto } from './damaged-outbound-delivery-pick.dto';

export class UpdateOutboundDeliveryStatusDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsIn(outboundDeliveryStatusEnum.enumValues)
  status: OutboundDeliveryStatus;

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
}
