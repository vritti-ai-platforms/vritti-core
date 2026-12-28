import { IsNotEmpty, IsNumber, IsPositive, IsUUID } from 'class-validator';

export class WeighDeliveryAllocationDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  allocationId: string;

  // What the pieces picked weigh together, in the item's stock unit
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;
}
