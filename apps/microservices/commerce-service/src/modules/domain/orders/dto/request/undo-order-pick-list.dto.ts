import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsNotEmpty, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { OrderMaterialReturnDto } from './order-material-return.dto';

export class UndoOrderPickListDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique((entry: OrderMaterialReturnDto) => entry.materialId)
  @ValidateNested({ each: true })
  @Type(() => OrderMaterialReturnDto)
  materialReturns?: OrderMaterialReturnDto[];
}
