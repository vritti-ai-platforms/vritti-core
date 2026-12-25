import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNotEmpty, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateCatalogDto {
  @ApiProperty({ description: 'A channel the sales organization sells through; it has one catalog per channel' })
  @IsUUID('7')
  distributionChannelId: string;

  @Trim({ nullify: false })
  @ApiProperty({ example: 'Retail' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ description: "The pricing scheme that builds this catalog's prices" })
  @IsUUID('7')
  pricingSchemeId: string;

  @ApiProperty({ description: 'Whether the prices this catalog gives include tax' })
  @IsBoolean()
  taxInclusive: boolean;
}

export class UpdateCatalogDto {
  @Trim({ nullify: false })
  @ApiProperty({ example: 'Retail' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @ApiProperty({ description: "The pricing scheme that builds this catalog's prices" })
  @IsUUID('7')
  pricingSchemeId: string;

  @ApiProperty({ description: 'Whether the prices this catalog gives include tax' })
  @IsBoolean()
  taxInclusive: boolean;
}

export class SetCatalogActiveDto {
  @ApiProperty()
  @IsBoolean()
  isActive: boolean;
}
