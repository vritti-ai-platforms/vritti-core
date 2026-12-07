import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PackagingTypeResponseDto } from './packaging-type-response.dto';

export class PackagingTypeTableResponseDto extends TableResponseDto<PackagingTypeResponseDto> {
  @ApiProperty({ type: [PackagingTypeResponseDto] })
  declare result: PackagingTypeResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
