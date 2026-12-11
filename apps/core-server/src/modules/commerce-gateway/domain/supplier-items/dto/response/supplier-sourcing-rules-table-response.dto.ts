import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { SupplierSourcingRuleTableRowResponseDto } from './supplier-sourcing-rule-table-row-response.dto';

export class SupplierSourcingRulesTableResponseDto extends TableResponseDto<SupplierSourcingRuleTableRowResponseDto> {
  @ApiProperty({ type: [SupplierSourcingRuleTableRowResponseDto] })
  declare result: SupplierSourcingRuleTableRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
