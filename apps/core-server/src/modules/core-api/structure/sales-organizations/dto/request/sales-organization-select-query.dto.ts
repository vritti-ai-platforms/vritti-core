import { ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { IsOptional, IsUUID } from 'class-validator';

export class SalesOrganizationSelectQueryDto extends SelectOptionsQueryDto {
  @ApiPropertyOptional({
    description: 'Only sales organizations of this legal entity. Omit for every one in the organization.',
  })
  @IsOptional()
  @IsUUID('7')
  legalEntityId?: string;
}
