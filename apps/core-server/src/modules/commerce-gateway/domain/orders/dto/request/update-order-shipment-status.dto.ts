import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsIn, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { ORDER_SHIPMENT_STATUSES, type OrderShipmentStatusValue } from '../../order-statuses';
import { DamagedOrderPickDto } from './damaged-order-pick.dto';
import { MaterialReturnDto } from './material-return.dto';
import { OrderPackageLocationDto } from './order-package-location.dto';

export class UpdateOrderShipmentStatusDto {
  @ApiProperty({ description: 'Target shipment status', example: 'IN_TRANSIT', enum: ORDER_SHIPMENT_STATUSES })
  @IsIn(ORDER_SHIPMENT_STATUSES)
  shipmentStatus: OrderShipmentStatusValue;

  @ApiPropertyOptional({
    description:
      'The unverified picks to write off as damaged when this change ends the order’s packing; the rest go back to stock',
    type: [DamagedOrderPickDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DamagedOrderPickDto)
  damagedPicks?: DamagedOrderPickDto[];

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
    type: [OrderPackageLocationDto],
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique((entry: OrderPackageLocationDto) => entry.packageId, { message: 'Each package can be listed once.' })
  @ValidateNested({ each: true })
  @Type(() => OrderPackageLocationDto)
  packageLocations?: OrderPackageLocationDto[];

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
