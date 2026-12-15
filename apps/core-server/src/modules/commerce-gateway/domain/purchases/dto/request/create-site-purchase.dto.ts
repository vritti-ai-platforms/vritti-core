import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateSitePurchaseDto {
  @ApiProperty({ description: 'Purchasing organization that buys the items, one serving the site', format: 'uuid' })
  @IsUUID()
  purchasingOrganizationId: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Notes', nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}
