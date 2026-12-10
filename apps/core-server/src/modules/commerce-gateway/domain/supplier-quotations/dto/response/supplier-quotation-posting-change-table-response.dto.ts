import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { SupplierQuotationPostingChangeResponseDto } from './supplier-quotation-posting-change-response.dto';

export class SupplierQuotationPostingChangeTableResponseDto extends TableResponseDto<SupplierQuotationPostingChangeResponseDto> {
  @ApiProperty({ type: [SupplierQuotationPostingChangeResponseDto] })
  declare result: SupplierQuotationPostingChangeResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
