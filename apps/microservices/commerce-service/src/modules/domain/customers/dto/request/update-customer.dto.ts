import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { type CustomerTaxLiability, customerTaxLiabilityEnum } from '@/db/schema';

export class UpdateCustomerDto {
  @IsUUID('7')
  id: string;

  // Left out, the customer has no payment term of their own
  @IsOptional()
  @IsUUID('7')
  paymentTermId?: string;

  @IsIn(customerTaxLiabilityEnum.enumValues)
  taxLiability: CustomerTaxLiability;
}
