import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsUUID, ValidateIf } from 'class-validator';

export const UndoOrderPackingStockValues = {
  KEEP: 'KEEP' as const,
  MOVE: 'MOVE' as const,
};
export type UndoOrderPackingStock = (typeof UndoOrderPackingStockValues)[keyof typeof UndoOrderPackingStockValues];

export class UndoOrderPackingDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsIn(Object.values(UndoOrderPackingStockValues))
  stock: UndoOrderPackingStock;

  @ValidateIf((dto: UndoOrderPackingDto) => dto.stock === UndoOrderPackingStockValues.MOVE)
  @IsUUID('7')
  locationId?: string;

  @IsOptional()
  @IsBoolean()
  clearShippingArea?: boolean;
}
