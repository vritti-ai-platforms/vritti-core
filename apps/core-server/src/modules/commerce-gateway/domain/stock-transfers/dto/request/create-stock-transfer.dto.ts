import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateStockTransferDto {
  @ApiProperty({ description: 'An internal supplier: the site of ours the stock comes from' })
  @IsUUID('7')
  supplierId: string;

  @ApiProperty({
    description: 'A purchasing organization serving the site, in which the internal supplier is enrolled',
  })
  @IsUUID('7')
  purchasingOrganizationId: string;

  @ApiPropertyOptional({ description: 'Notes for the supplying site', maxLength: 2000, nullable: true })
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}
