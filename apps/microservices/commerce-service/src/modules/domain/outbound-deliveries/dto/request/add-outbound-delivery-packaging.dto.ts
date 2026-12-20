import { IsNotEmpty, IsNumber, IsPositive, IsUUID } from 'class-validator';

// Packaging material the order goes out in: so much of one packaging item
export class AddOutboundDeliveryPackagingDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  inventoryItemId: string;

  // In the item's stock unit
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;
}
