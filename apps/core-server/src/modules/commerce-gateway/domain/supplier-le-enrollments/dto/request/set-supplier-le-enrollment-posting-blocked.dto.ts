import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetSupplierLeEnrollmentPostingBlockedDto {
  @ApiProperty({ description: "Stops posting the supplier's invoices and payments in this legal entity" })
  @IsBoolean()
  postingBlocked: boolean;
}
