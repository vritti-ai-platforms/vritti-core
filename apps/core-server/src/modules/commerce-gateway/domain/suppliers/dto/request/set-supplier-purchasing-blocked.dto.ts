import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetSupplierPurchasingBlockedDto {
  @ApiProperty({ description: 'Stops buying from the supplier in every purchasing organization' })
  @IsBoolean()
  purchasingBlocked: boolean;
}
