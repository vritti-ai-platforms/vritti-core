import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { type PriceExclusionProcedure, PriceExclusionProcedureValues } from '@/db/schema';

export class PricingSchemeExclusionInputDto {
  @IsIn(Object.values(PriceExclusionProcedureValues))
  procedure: PriceExclusionProcedure;

  @IsUUID('7')
  priceExclusionGroupId: string;

  @IsOptional()
  @IsUUID('7')
  secondPriceExclusionGroupId?: string;
}
