import { ApiProperty } from '@nestjs/swagger';

export class PurchaseItemOrderMultipleResponseDto {
  @ApiProperty({ description: 'A unit the supplier sells the item in' })
  uomId: string;

  @ApiProperty({
    description: "The step the supplier sells the unit in at the item's site; null for any quantity",
    type: Number,
    nullable: true,
    example: 40,
  })
  orderMultiple: number | null;
}
