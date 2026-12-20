import { OutboundDeliveryMaterialReturnDto } from '@domain/outbound-deliveries/dto/request/outbound-delivery-material-return.dto';
import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsIn, IsNotEmpty, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { type OrderStatus, orderStatusEnum } from '@/db/schema';

export class UpdateOrderStatusDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsIn(orderStatusEnum.enumValues)
  status: OrderStatus;

  // Where each package material of its delivery goes if this change cancels the order; unlisted material goes back to
  // its quant
  @IsOptional()
  @IsArray()
  @ArrayUnique((entry: OutboundDeliveryMaterialReturnDto) => entry.materialId)
  @ValidateNested({ each: true })
  @Type(() => OutboundDeliveryMaterialReturnDto)
  materialReturns?: OutboundDeliveryMaterialReturnDto[];
}
