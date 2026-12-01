import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetSupplierPurchasingOrgBlockedDto {
  @ApiProperty({ description: 'Whether buying from the supplier is blocked in this purchasing organization' })
  @IsBoolean()
  purchasingBlocked: boolean;
}
