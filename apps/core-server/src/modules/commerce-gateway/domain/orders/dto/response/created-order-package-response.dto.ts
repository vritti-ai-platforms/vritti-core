import { ApiProperty } from '@nestjs/swagger';

export class CreatedOrderPackageResponseDto {
  @ApiProperty({ description: 'The new package' })
  id: string;

  @ApiProperty({ description: 'The order number and the sequence', example: 'SO-0042-1' })
  label: string;
}
