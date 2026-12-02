import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetSupplierLeEnrollmentPaymentBlockedDto {
  @ApiProperty({ description: 'Holds payments to the supplier from this legal entity' })
  @IsBoolean()
  paymentBlocked: boolean;
}
