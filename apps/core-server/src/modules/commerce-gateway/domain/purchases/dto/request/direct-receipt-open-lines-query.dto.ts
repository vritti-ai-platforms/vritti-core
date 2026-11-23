import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class DirectReceiptOpenLinesQueryDto {
  @ApiProperty({ description: 'Supplier whose released allocations a direct receipt may still receive' })
  @IsUUID('7')
  supplierId: string;
}
