import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { CUSTOMER_BILLING_VIEWS, type CustomerBillingView } from '../../constants/customer-billing.constants';

export class CustomerBillingTableQueryDto {
  @ApiProperty({
    description: 'ISSUED lists the invoices the site raised; RECEIVED the invoices addressed to the site',
    enum: CUSTOMER_BILLING_VIEWS,
  })
  @IsIn(CUSTOMER_BILLING_VIEWS)
  view: CustomerBillingView;
}
