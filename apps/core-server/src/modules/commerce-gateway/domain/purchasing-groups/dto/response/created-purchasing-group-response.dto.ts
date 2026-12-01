import { ApiProperty } from '@nestjs/swagger';

export class CreatedPurchasingGroupResponseDto {
  @ApiProperty({ description: 'The new purchasing group' })
  id: string;

  @ApiProperty({ description: 'Its code', example: 'pharma' })
  code: string;
}
