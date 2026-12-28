import { ReleaseListedPurchaseItemsDto } from '@domain/purchases/dto/request/release-listed-purchase-items.dto';
import { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';

export class ReleaseListedItemsDto extends ReleaseListedPurchaseItemsDto {
  // The sites the items are for and those of ours that may supply them
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SiteTaxContextDto)
  siteTaxContexts: SiteTaxContextDto[];
}
