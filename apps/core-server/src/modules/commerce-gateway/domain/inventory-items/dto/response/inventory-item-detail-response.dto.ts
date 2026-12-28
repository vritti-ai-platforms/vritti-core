import { ApiProperty } from '@nestjs/swagger';
import { InventoryItemResponseDto } from './inventory-item-response.dto';
import { ItemFiguresResponseDto } from './item-figures-response.dto';

export class InventoryItemDetailResponseDto extends InventoryItemResponseDto {
  @ApiProperty({
    type: ItemFiguresResponseDto,
    description:
      'What the item weighs and measures as it was entered, each in its own unit; the figures beside it are in g, ml and mm',
  })
  figures: ItemFiguresResponseDto;
}
