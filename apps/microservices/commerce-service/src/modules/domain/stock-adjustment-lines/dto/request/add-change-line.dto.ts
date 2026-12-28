import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsUUID } from 'class-validator';

export class AddChangeLineDto {
  @IsUUID('7')
  @IsNotEmpty()
  adjustmentId: string;

  @IsUUID('7')
  quantId: string;

  @IsOptional()
  @IsNumber()
  uomQty?: number;

  // How many whole pieces, for an item counted in pieces of its own weight and entered in another unit
  @IsOptional()
  @IsInt()
  pieces?: number;

  @IsUUID('7')
  uomId: string;
}
