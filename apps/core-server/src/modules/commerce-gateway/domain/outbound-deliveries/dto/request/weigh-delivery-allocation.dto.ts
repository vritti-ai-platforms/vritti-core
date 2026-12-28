import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsPositive } from 'class-validator';

export class WeighDeliveryAllocationDto {
  @ApiProperty({ description: "What the pieces picked weigh together, in the item's stock unit", example: 66.019 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;
}
