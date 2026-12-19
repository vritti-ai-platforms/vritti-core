import { Trim } from '@vritti/api-sdk/decorators';
import { IsDateString, IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

export class SetCustomerBillingEInvoiceDto {
  // The invoice or credit note
  @IsUUID('7')
  id: string;

  // The reference the tax authority's e-invoice system gave the document
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  reference: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  ackNumber: string;

  // When the system acknowledged it
  @IsDateString({ strict: true })
  ackDate: string;
}
