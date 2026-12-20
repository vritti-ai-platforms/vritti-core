import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';

export class PackageMaterialCandidateRowResponseDto {
  @ApiProperty({ description: 'Inventory item ID of the packaging material', format: 'uuid' })
  inventoryItemId: string;

  @ApiProperty({ example: 'Bubble Wrap' })
  name: string;

  @ApiProperty({ type: String, nullable: true, example: 'PKG-BW-01' })
  sku: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Symbol of the item’s stock unit', example: 'm' })
  uomSymbol: string | null;

  @ApiProperty({ description: 'Whether the item’s stock unit takes a fractional quantity' })
  allowDecimal: boolean;

  @ApiProperty({
    description: 'Stock of the item free at the outbound delivery’s site, outside shipping locations',
    example: 120,
  })
  freeStock: number;

  @ApiProperty({ description: 'How much of the item the package already holds; 0 when none', example: 0 })
  inPackage: number;
}

export class PackageMaterialCandidateTableResponseDto extends TableResponseDto<PackageMaterialCandidateRowResponseDto> {
  @ApiProperty({ type: [PackageMaterialCandidateRowResponseDto] })
  declare result: PackageMaterialCandidateRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
