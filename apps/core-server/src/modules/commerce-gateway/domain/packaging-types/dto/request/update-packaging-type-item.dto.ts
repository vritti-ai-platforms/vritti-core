import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsPositive } from 'class-validator';

export class UpdatePackagingTypeItemDto {
  @ApiProperty({
    description: 'How much of the item one package uses, in its stock unit, greater than 0 with up to 3 decimals',
    example: 2,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;
}
