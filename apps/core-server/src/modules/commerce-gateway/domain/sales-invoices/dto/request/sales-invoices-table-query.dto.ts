import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { SALES_INVOICE_VIEWS, type SalesInvoiceView } from '../../constants/sales-invoice.constants';

export class SalesInvoicesTableQueryDto {
  @ApiProperty({
    description: 'ISSUED lists the invoices the site raised; RECEIVED the invoices addressed to the site',
    enum: SALES_INVOICE_VIEWS,
  })
  @IsIn(SALES_INVOICE_VIEWS)
  view: SalesInvoiceView;
}
