import { ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { IsOptional, IsUUID } from 'class-validator';

export class DivisionSelectQueryDto extends SelectOptionsQueryDto {
  @ApiPropertyOptional({
    description:
      'Only the divisions this sales organization has switched on. Omit for every active one of the organization.',
  })
  @IsOptional()
  @IsUUID('7')
  salesOrganizationId?: string;
}
