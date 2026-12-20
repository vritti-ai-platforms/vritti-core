import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsPositive, IsUUID, ValidateIf } from 'class-validator';

export class UpdateDeliveryPackageMaterialDto {
  @ApiProperty({
    description: 'How much of the material the package uses now, in the item’s stock unit',
    example: 2,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;

  @ApiPropertyOptional({
    description:
      'Storage location at the outbound delivery’s site the freed material goes back to when the quantity goes down; null writes it off as wasted',
    type: String,
    nullable: true,
  })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsUUID('7')
  restockLocationId?: string | null;
}
