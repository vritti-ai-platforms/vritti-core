import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PricingSchemeResponseDto } from './pricing-scheme-response.dto';

export class PricingSchemeTableResponseDto extends TableResponseDto<PricingSchemeResponseDto> {
  @ApiProperty({ type: [PricingSchemeResponseDto] })
  declare result: PricingSchemeResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
