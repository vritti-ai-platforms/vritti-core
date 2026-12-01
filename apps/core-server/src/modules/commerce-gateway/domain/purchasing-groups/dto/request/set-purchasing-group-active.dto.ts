import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetPurchasingGroupActiveDto {
  @ApiProperty({ description: 'Whether site items, purchases and purchase orders can take the purchasing group' })
  @IsBoolean()
  isActive: boolean;
}
