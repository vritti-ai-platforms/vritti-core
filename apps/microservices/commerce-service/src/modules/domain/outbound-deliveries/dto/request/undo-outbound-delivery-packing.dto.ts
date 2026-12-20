import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsUUID, ValidateIf } from 'class-validator';

export const UndoOutboundDeliveryPackingStockValues = {
  KEEP: 'KEEP' as const,
  MOVE: 'MOVE' as const,
};
export type UndoOutboundDeliveryPackingStock =
  (typeof UndoOutboundDeliveryPackingStockValues)[keyof typeof UndoOutboundDeliveryPackingStockValues];

export class UndoOutboundDeliveryPackingDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsIn(Object.values(UndoOutboundDeliveryPackingStockValues))
  stock: UndoOutboundDeliveryPackingStock;

  @ValidateIf((dto: UndoOutboundDeliveryPackingDto) => dto.stock === UndoOutboundDeliveryPackingStockValues.MOVE)
  @IsUUID('7')
  locationId?: string;

  @IsOptional()
  @IsBoolean()
  clearShippingArea?: boolean;
}
