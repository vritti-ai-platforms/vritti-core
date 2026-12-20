import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsNotEmpty, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { OutboundDeliveryMaterialReturnDto } from './outbound-delivery-material-return.dto';

export class UndoOutboundDeliveryPickListDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique((entry: OutboundDeliveryMaterialReturnDto) => entry.materialId)
  @ValidateNested({ each: true })
  @Type(() => OutboundDeliveryMaterialReturnDto)
  materialReturns?: OutboundDeliveryMaterialReturnDto[];
}
