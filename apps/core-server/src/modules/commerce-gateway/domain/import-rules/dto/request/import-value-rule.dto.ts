import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsISO31661Alpha2, IsNumber, IsOptional, IsPositive, Max } from 'class-validator';

export class UpdateImportValueRuleDto {
  @ApiProperty({ description: 'Whether the country charges on the freight to it too' })
  @IsBoolean()
  includesFreight: boolean;

  @ApiProperty({ description: 'Whether the country charges on the insurance of the goods too' })
  @IsBoolean()
  includesInsurance: boolean;

  @ApiPropertyOptional({
    description: 'Percentage of the goods customs takes as freight that is not known; left out, it has to be known',
    example: 20,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  @Max(100)
  assumedFreightPercent?: number | null;

  @ApiPropertyOptional({
    description: 'Percentage of the goods customs takes as insurance that is not known; left out, it has to be known',
    example: 1.125,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  @Max(100)
  assumedInsurancePercent?: number | null;
}

export class CreateImportValueRuleDto extends UpdateImportValueRuleDto {
  @ApiProperty({ description: 'Country (ISO 3166-1 alpha-2)', example: 'IN' })
  @IsISO31661Alpha2()
  countryCode: string;
}
