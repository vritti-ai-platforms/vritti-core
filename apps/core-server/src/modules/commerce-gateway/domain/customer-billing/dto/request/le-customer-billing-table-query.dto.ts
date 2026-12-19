import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { LE_CUSTOMER_BILLING_VIEWS, type LeCustomerBillingView } from '../../constants/customer-billing.constants';

export class LeCustomerBillingTableQueryDto {
  @ApiProperty({
    description:
      "ISSUED lists the legal entity's invoices and credit notes; RECEIVED those other legal entities raised to it; E_INVOICE_PENDING its own still waiting for the tax authority's e-invoice reference",
    enum: LE_CUSTOMER_BILLING_VIEWS,
  })
  @IsIn(LE_CUSTOMER_BILLING_VIEWS)
  view: LeCustomerBillingView;
}
