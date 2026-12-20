import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsPositive, IsUUID } from 'class-validator';

export class AddOutboundDeliveryPackagingDto {
  @ApiProperty({ description: 'The packaging item the order goes out in: an inventory item of type Packaging' })
  @IsUUID('7')
  @IsNotEmpty()
  inventoryItemId: string;

  @ApiProperty({ description: 'How much of it, in the item’s stock unit', example: 1 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;
}
