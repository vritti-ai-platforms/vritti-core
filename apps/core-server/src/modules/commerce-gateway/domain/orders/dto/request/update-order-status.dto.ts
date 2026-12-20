import { MaterialReturnDto } from '@commerce/outbound-deliveries/dto/request/material-return.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsIn, IsOptional, ValidateNested } from 'class-validator';
import { ORDER_STATUSES, type OrderStatusValue } from '../../order-statuses';

export class UpdateOrderStatusDto {
  @ApiProperty({
    description: 'Target order status: a cancellation, or a return of what the customer has',
    example: 'CANCELLED_BEFORE_FULFILLMENT',
    enum: ORDER_STATUSES,
  })
  @IsIn(ORDER_STATUSES)
  status: OrderStatusValue;

  @ApiPropertyOptional({
    description:
      'Where each listed package material of its delivery goes when this change cancels the order; material not listed goes back to where it came from',
    type: [MaterialReturnDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MaterialReturnDto)
  materialReturns?: MaterialReturnDto[];
}
