import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsIn, IsOptional, ValidateNested } from 'class-validator';
import { ORDER_STATUSES, type OrderStatusValue } from '../../order-statuses';
import { DamagedOrderPickDto } from './damaged-order-pick.dto';
import { MaterialReturnDto } from './material-return.dto';

export class UpdateOrderStatusDto {
  @ApiProperty({ description: 'Target order status', example: 'PACKING_IN_PROGRESS', enum: ORDER_STATUSES })
  @IsIn(ORDER_STATUSES)
  status: OrderStatusValue;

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
      'Where each listed package material goes when this change cancels the order; material not listed goes back to where it came from',
    type: [MaterialReturnDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MaterialReturnDto)
  materialReturns?: MaterialReturnDto[];
}
