import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsIn, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import {
  OUTBOUND_DELIVERY_SHIPMENT_STATUSES,
  type OutboundDeliveryShipmentStatusValue,
} from '../../outbound-delivery-statuses';
import { DamagedOutboundDeliveryPickDto } from './damaged-outbound-delivery-pick.dto';
import { DeliveryPackageLocationDto } from './delivery-package-location.dto';
import { MaterialReturnDto } from './material-return.dto';

export class UpdateOutboundDeliveryShipmentStatusDto {
  @ApiProperty({
    description: 'Target shipment status',
    example: 'IN_TRANSIT',
    enum: OUTBOUND_DELIVERY_SHIPMENT_STATUSES,
  })
  @IsIn(OUTBOUND_DELIVERY_SHIPMENT_STATUSES)
  shipmentStatus: OutboundDeliveryShipmentStatusValue;

  @ApiPropertyOptional({
    description:
      'The unverified picks to write off as damaged when this change ends the order’s packing; the rest go back to stock',
    type: [DamagedOutboundDeliveryPickDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DamagedOutboundDeliveryPickDto)
  damagedPicks?: DamagedOutboundDeliveryPickDto[];

  @ApiPropertyOptional({
    description:
      'The shipping location the packed order waits in for its courier. Needed when the status moves to PICKUP_PENDING',
  })
  @IsOptional()
  @IsUUID('7')
  shippingLocationId?: string;

  @ApiPropertyOptional({
    description:
      'The shipping location each package waits in, one entry per package of the order. Send this or shippingLocationId, not both',
    type: [DeliveryPackageLocationDto],
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique((entry: DeliveryPackageLocationDto) => entry.packageId, { message: 'Each package can be listed once.' })
  @ValidateNested({ each: true })
  @Type(() => DeliveryPackageLocationDto)
  packageLocations?: DeliveryPackageLocationDto[];

  @ApiPropertyOptional({
    description:
      'Where each listed package material goes when this change cancels the order; material not listed goes back to where it came from',
    type: [MaterialReturnDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MaterialReturnDto)
  materialReturns?: MaterialReturnDto[];
}
