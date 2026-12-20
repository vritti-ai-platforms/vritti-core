import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsIn, IsOptional, ValidateNested } from 'class-validator';
import { OUTBOUND_DELIVERY_STATUSES, type OutboundDeliveryStatusValue } from '../../outbound-delivery-statuses';
import { DamagedOutboundDeliveryPickDto } from './damaged-outbound-delivery-pick.dto';

export class UpdateOutboundDeliveryStatusDto {
  @ApiProperty({ description: 'Target delivery status', example: 'PACKING', enum: OUTBOUND_DELIVERY_STATUSES })
  @IsIn(OUTBOUND_DELIVERY_STATUSES)
  status: OutboundDeliveryStatusValue;

  @ApiPropertyOptional({
    description:
      'The unverified picks to write off as damaged when this change ends the outbound delivery’s packing; the rest go back to stock',
    type: [DamagedOutboundDeliveryPickDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DamagedOutboundDeliveryPickDto)
  damagedPicks?: DamagedOutboundDeliveryPickDto[];
}
