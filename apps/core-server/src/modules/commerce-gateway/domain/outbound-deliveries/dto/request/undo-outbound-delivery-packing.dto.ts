import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsUUID, ValidateIf } from 'class-validator';
import { type UndoPackingStockMode, UndoPackingStockModeValues } from '../../outbound-delivery-statuses';

export class UndoOutboundDeliveryPackingDto {
  @ApiProperty({
    description:
      'What happens to the packed stock: KEEP leaves it in the shipping area, MOVE takes it to the storage location in locationId',
    enum: Object.values(UndoPackingStockModeValues),
    example: UndoPackingStockModeValues.KEEP,
  })
  @IsIn(Object.values(UndoPackingStockModeValues))
  stock: UndoPackingStockMode;

  @ApiPropertyOptional({
    description:
      'Storage location at the outbound delivery’s site the packed stock moves to. Required when stock is MOVE',
    format: 'uuid',
  })
  @ValidateIf((dto: UndoOutboundDeliveryPackingDto) => dto.stock === UndoPackingStockModeValues.MOVE)
  @IsUUID('7', { message: 'Choose the storage location the packed stock moves to.' })
  locationId?: string;

  @ApiPropertyOptional({
    description: "With MOVE, also clear the packages' shipping area; ignored with KEEP",
    type: Boolean,
  })
  @IsOptional()
  @IsBoolean()
  clearShippingArea?: boolean;
}
