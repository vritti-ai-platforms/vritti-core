import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { SupplierPurchasingOrgResponseDto } from './supplier-purchasing-org-response.dto';

export class SupplierPurchasingOrgTableResponseDto extends TableResponseDto<SupplierPurchasingOrgResponseDto> {
  @ApiProperty({ type: [SupplierPurchasingOrgResponseDto] })
  declare result: SupplierPurchasingOrgResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
