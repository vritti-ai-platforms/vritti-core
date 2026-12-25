import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PriceListMemberResponseDto } from './price-list-member-response.dto';

export class PriceListMemberTableResponseDto extends TableResponseDto<PriceListMemberResponseDto> {
  @ApiProperty({ type: [PriceListMemberResponseDto] })
  declare result: PriceListMemberResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
