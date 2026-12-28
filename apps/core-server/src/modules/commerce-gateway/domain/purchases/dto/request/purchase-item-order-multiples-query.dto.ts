import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class PurchaseItemOrderMultiplesQueryDto {
  @ApiProperty({ description: 'The supplier the item is allocated to' })
  @IsUUID('7')
  supplierId: string;
}
