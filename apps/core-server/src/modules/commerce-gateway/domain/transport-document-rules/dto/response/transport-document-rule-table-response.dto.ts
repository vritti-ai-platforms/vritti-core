import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { TransportDocumentRuleResponseDto } from './transport-document-rule-response.dto';

export class TransportDocumentRuleTableResponseDto extends TableResponseDto<TransportDocumentRuleResponseDto> {
  @ApiProperty({ type: [TransportDocumentRuleResponseDto] })
  declare result: TransportDocumentRuleResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
