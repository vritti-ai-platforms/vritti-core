import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { SupplierBillingResponseDto } from './supplier-billing-response.dto';

export class SupplierBillingTableResponseDto extends TableResponseDto<SupplierBillingResponseDto> {
  @ApiProperty({ type: [SupplierBillingResponseDto] })
  declare result: SupplierBillingResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
