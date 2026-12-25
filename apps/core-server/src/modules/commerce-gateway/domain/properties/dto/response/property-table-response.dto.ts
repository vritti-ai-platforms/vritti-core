import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PropertyResponseDto } from './property-response.dto';

export class PropertyTableResponseDto extends TableResponseDto<PropertyResponseDto> {
  @ApiProperty({ type: [PropertyResponseDto] })
  declare result: PropertyResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
