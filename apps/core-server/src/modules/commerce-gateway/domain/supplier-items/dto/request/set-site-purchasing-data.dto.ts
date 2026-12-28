import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsPositive, IsUUID, Max, Min, ValidateIf } from 'class-validator';

export class SetSitePurchasingDataDto {
  @ApiProperty({
    description: "A purchasing organization serving the site, whose values for every site the site's own override",
  })
  @IsUUID('7')
  purchasingOrganizationId: string;

  @ApiPropertyOptional({
    description:
      "The site's own lead time in whole days; null follows the purchasing organization's for every site, else the default",
    minimum: 0,
    maximum: 365,
    nullable: true,
    type: Number,
  })
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  @Max(365)
  leadTimeDays: number | null;

  @ApiPropertyOptional({
    description:
      "The site's own minimum order quantity; null follows the purchasing organization's for every site, else the default",
    nullable: true,
    type: Number,
  })
  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  minOrderQuantity: number | null;

  @ApiPropertyOptional({
    description:
      'The step the supplier sells in: every order is a whole number of these, and so is the minimum; null means any quantity',
    nullable: true,
    type: Number,
  })
  @ValidateIf((_, value) => value !== null)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  orderMultiple: number | null;
}
