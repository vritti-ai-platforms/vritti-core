import { ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { IsISO31661Alpha2, IsOptional, IsUUID } from 'class-validator';

export class ImportChargesSelectQueryDto extends SelectOptionsQueryDto {
  @ApiPropertyOptional({ description: 'Only the charges of this country (ISO 3166-1 alpha-2)', example: 'IN' })
  @IsOptional()
  @IsISO31661Alpha2()
  countryCode?: string;

  @ApiPropertyOptional({ description: 'A charge to leave out', format: 'uuid' })
  @IsOptional()
  @IsUUID('7')
  excludeId?: string;
}
