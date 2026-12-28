import { CreatePurchaseAllocationsFromPreferredDto } from '@domain/purchase-item-allocations/dto/request/create-purchase-allocations-from-preferred.dto';
import { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';

export class AllocateToPreferredDto extends CreatePurchaseAllocationsFromPreferredDto {
  // The sites the items are for and those of ours that may supply them
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SiteTaxContextDto)
  siteTaxContexts: SiteTaxContextDto[];
}
