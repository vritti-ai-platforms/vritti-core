import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RejectPurchaseOrderDto {
  @ApiProperty({
    description: 'Why the order goes back to draft',
    example: 'Order the smaller pack instead.',
    maxLength: 500,
  })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}
