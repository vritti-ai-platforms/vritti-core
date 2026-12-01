import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetSupplierPostingBlockedDto {
  @ApiProperty({ description: "Stops posting the supplier's invoices and payments in every legal entity" })
  @IsBoolean()
  postingBlocked: boolean;
}
