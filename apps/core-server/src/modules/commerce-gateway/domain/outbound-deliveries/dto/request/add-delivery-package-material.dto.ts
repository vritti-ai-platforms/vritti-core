import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsPositive, IsUUID } from 'class-validator';

export class AddDeliveryPackageMaterialDto {
  @ApiProperty({ description: 'The packaging material to put in the package: an inventory item of type Packaging' })
  @IsUUID('7')
  @IsNotEmpty()
  inventoryItemId: string;

  @ApiProperty({ description: 'How much of it, in the item’s stock unit', example: 1 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;
}
