import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetSupplierPurchasingOrgActiveDto {
  @ApiProperty({ description: 'Whether the supplier is active in this purchasing organization', example: true })
  @IsBoolean()
  isActive: boolean;
}
