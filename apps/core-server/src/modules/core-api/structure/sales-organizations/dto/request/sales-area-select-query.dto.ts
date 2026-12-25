import { ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { IsOptional, IsUUID } from 'class-validator';

export class SalesAreaSelectQueryDto extends SelectOptionsQueryDto {
  @ApiPropertyOptional({
    description: 'Only sales areas of this legal entity’s sales organizations. Omit for every one in the organization.',
  })
  @IsOptional()
  @IsUUID('7')
  legalEntityId?: string;
}
