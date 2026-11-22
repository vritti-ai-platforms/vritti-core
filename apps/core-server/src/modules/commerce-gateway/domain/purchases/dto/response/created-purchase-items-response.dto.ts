import { ApiProperty } from '@nestjs/swagger';

export class CreatedPurchaseItemsResponseDto {
  @ApiProperty({ description: 'How many items were added, each a new line', example: 46 })
  added: number;
}
