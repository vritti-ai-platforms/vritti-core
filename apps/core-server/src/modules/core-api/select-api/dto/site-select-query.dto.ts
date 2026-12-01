import { ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform } from 'class-transformer';
import { IsArray, IsOptional, IsUUID } from 'class-validator';

export class SiteSelectQueryDto extends SelectOptionsQueryDto {
  @ApiPropertyOptional({
    type: [String],
    description: 'Only these sites (comma-separated or repeated); every site of the workspace when omitted',
  })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsUUID('7', { each: true })
  ids?: string[];

  @ApiPropertyOptional({
    description: 'Lists only the sites that do not carry this inventory item yet, the ones it can be added to',
  })
  @IsOptional()
  @IsUUID('7')
  notCarrying?: string;
}
