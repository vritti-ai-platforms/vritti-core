import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';

export class SiteItemCandidateRowDto {
  @ApiProperty({ description: 'Inventory item ID', format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  sku: string;

  @ApiProperty({ enum: ['RAW_MATERIAL', 'SEMI_FINISHED', 'FINISHED_GOOD', 'PACKAGING', 'CONSUMABLE'] })
  type: 'RAW_MATERIAL' | 'SEMI_FINISHED' | 'FINISHED_GOOD' | 'PACKAGING' | 'CONSUMABLE';

  @ApiProperty()
  categoryName: string;

  @ApiProperty({ description: "The item's primary unit, which stock levels are entered in" })
  uomSymbol: string;

  @ApiProperty({ description: "Whether the item's primary unit can be counted in fractions" })
  uomAllowDecimal: boolean;
}

export class SiteItemCandidateTableResponseDto extends TableResponseDto<SiteItemCandidateRowDto> {
  @ApiProperty({ type: [SiteItemCandidateRowDto] })
  declare result: SiteItemCandidateRowDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty()
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
