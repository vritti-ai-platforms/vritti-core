import { ApiProperty } from '@nestjs/swagger';

export class CreatedPropertyResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'weight' })
  code: string;
}
