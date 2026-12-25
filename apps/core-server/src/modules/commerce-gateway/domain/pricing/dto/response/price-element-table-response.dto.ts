import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PriceElementResponseDto } from './price-element-response.dto';

export class PriceElementTableResponseDto extends TableResponseDto<PriceElementResponseDto> {
  @ApiProperty({ type: [PriceElementResponseDto] })
  declare result: PriceElementResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
