import { ApiProperty } from '@nestjs/swagger';

export class PurchaseRaisedBySiteResponseDto {
  @ApiProperty({ description: 'Site ID' })
  id: string;

  @ApiProperty({ description: 'Site name', example: 'Ruwi Outlet' })
  name: string;

  @ApiProperty({ description: 'Site code', example: 'ruwi' })
  code: string;
}
