import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { SalesInvoiceResponseDto } from './sales-invoice-response.dto';

export class SalesInvoiceTableResponseDto extends TableResponseDto<SalesInvoiceResponseDto> {
  @ApiProperty({ type: [SalesInvoiceResponseDto] })
  declare result: SalesInvoiceResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
