import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class RefuseSupplierBillingLineDto {
  @ApiProperty({
    description:
      'Whether what the line bills of goods not received is refused, so only what came is owed, or kept waiting for the goods',
  })
  @IsBoolean()
  isRefused: boolean;
}
