import { ApiProperty } from '@nestjs/swagger';

export class CreatedOrderResponseDto {
  @ApiProperty({ description: 'The new order' })
  id: string;

  @ApiProperty({ description: 'Sequential order number', example: 'ORD-00042' })
  orderNumber: string;
}
