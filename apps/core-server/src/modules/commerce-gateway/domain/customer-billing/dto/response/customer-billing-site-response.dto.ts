import { ApiProperty } from '@nestjs/swagger';

export class CustomerBillingSiteResponseDto {
  @ApiProperty({ description: 'Site ID' })
  id: string;

  @ApiProperty({ description: 'Site name', example: 'Kukatpally Warehouse' })
  name: string;

  @ApiProperty({ description: 'Site code', example: 'kkp-wh' })
  code: string;
}
