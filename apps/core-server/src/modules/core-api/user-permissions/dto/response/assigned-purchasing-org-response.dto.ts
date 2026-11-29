import { ApiProperty } from '@nestjs/swagger';

export class AssignedPurchasingOrgResponseDto {
  @ApiProperty({ example: 'uuid-here' })
  id: string;
  @ApiProperty({ example: 'PVS Central Purchasing' })
  name: string;
  @ApiProperty({ example: 'pvs-central' })
  code: string;
}
