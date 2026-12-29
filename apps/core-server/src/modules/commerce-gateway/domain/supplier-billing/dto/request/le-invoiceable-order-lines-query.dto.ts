import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class LeInvoiceableOrderLinesQueryDto {
  @ApiProperty({ description: 'Supplier whose order lines are listed' })
  @IsUUID('7')
  supplierId: string;
}
