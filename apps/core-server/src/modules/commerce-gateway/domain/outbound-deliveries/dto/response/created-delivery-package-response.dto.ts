import { ApiProperty } from '@nestjs/swagger';

export class CreatedDeliveryPackageResponseDto {
  @ApiProperty({ description: 'The new package' })
  id: string;

  @ApiProperty({ description: 'The outbound delivery number and the sequence', example: 'DLV-00042-1' })
  label: string;
}
