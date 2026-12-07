import { ApiProperty } from '@nestjs/swagger';

export class CreatedPackagingTypeResponseDto {
  @ApiProperty({ description: 'The new packaging type' })
  id: string;

  @ApiProperty({ example: 'small-carton' })
  code: string;
}
