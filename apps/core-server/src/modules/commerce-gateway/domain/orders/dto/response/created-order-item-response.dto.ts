import { ApiProperty } from '@nestjs/swagger';

export class CreatedOrderItemResponseDto {
  @ApiProperty({ description: 'The new line' })
  id: string;
}
