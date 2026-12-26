import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { type CustomerTaxLiability, customerTaxLiabilityEnum } from '@/db/schema';

export class CreateCustomerDto {
  @IsUUID('7')
  distributionChannelId: string;

  @IsUUID('7')
  partyId: string;

  @IsOptional()
  @IsUUID('7')
  paymentTermId?: string;

  @IsIn(customerTaxLiabilityEnum.enumValues)
  taxLiability: CustomerTaxLiability;
}
