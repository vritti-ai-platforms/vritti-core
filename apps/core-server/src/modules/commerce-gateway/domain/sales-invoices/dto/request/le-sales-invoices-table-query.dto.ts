import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { LE_SALES_INVOICE_VIEWS, type LeSalesInvoiceView } from '../../constants/sales-invoice.constants';

export class LeSalesInvoicesTableQueryDto {
  @ApiProperty({
    description:
      "ISSUED lists the legal entity's invoices and credit notes; RECEIVED those other legal entities raised to it; E_INVOICE_PENDING its own still waiting for the tax authority's e-invoice reference",
    enum: LE_SALES_INVOICE_VIEWS,
  })
  @IsIn(LE_SALES_INVOICE_VIEWS)
  view: LeSalesInvoiceView;
}
