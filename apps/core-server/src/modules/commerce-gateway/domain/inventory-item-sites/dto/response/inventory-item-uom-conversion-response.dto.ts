import { ApiProperty } from '@nestjs/swagger';
import { UOM_SIZE_KINDS, type UomSizeKind } from '../../../inventory-items/constants/uom-size-kinds';

export class SiteInventoryItemUomConversionResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() inventoryItemId: string;
  @ApiProperty() uomId: string;
  @ApiProperty() uomName: string;
  @ApiProperty() uomSymbol: string;
  @ApiProperty({ description: 'Count of the item primary UOM in the ratio.' }) primaryUomQty: number;
  @ApiProperty({ description: 'Count of this UOM in the ratio.' }) uomQty: number;
  @ApiProperty({ enum: UOM_SIZE_KINDS, description: 'Whether every batch has this size or each is measured' })
  sizeKind: UomSizeKind;
  @ApiProperty({
    description: 'How far, in percent, a batch may be from this size; null = any size',
    type: Number,
    nullable: true,
  })
  tolerancePercent: number | null;
  @ApiProperty({ description: 'Derived: 1 UOM unit = factor primary units.' }) toPrimaryConversionFactor: number;
  @ApiProperty({ description: 'Derived: 1 primary unit = factor UOM units.' }) toUomConversionFactor: number;
  @ApiProperty() canEdit: boolean;
  @ApiProperty() canDelete: boolean;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
