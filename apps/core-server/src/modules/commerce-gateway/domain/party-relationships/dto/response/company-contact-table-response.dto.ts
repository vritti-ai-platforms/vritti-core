import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CompanyContactResponseDto } from './company-contact-response.dto';

export class CompanyContactTableResponseDto extends TableResponseDto<CompanyContactResponseDto> {
  @ApiProperty({ type: [CompanyContactResponseDto] })
  declare result: CompanyContactResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty()
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
