import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsPositive, IsUUID } from 'class-validator';

export class AddPackagingTypeItemDto {
  @ApiProperty({ description: 'An inventory item of type Packaging that is not serial-tracked' })
  @IsUUID('7')
  @IsNotEmpty()
  inventoryItemId: string;

  @ApiProperty({
    description: 'How much of it one package uses, in the item’s stock unit, greater than 0 with up to 3 decimals',
    example: 1,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;
}
