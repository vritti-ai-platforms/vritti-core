import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreatePurchaseDto {
  @Trim()
  @ApiPropertyOptional({ description: 'Notes', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiProperty({ description: 'Whether supplier quotations are collected before sourcing' })
  @IsBoolean()
  quotationsRequired: boolean;

  @ApiPropertyOptional({
    description: 'Suppliers that must have posted a quotation to complete quotations',
    example: 2,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  minQuotations?: number;

  @ApiPropertyOptional({
    description:
      "A site of the purchasing organization to hand the purchase to: it becomes that site's own draft, which the site changes and submits for approval. Left out, the purchase is the purchasing organization's own draft, with items for any of its sites",
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  siteId?: string;
}
