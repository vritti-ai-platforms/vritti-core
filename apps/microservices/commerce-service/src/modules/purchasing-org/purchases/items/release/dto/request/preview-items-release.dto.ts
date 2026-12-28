import { PurchaseItemIdsDto } from '@domain/purchases/dto/request/purchase-item-ids.dto';
import { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { Type } from 'class-transformer';
import { IsArray, ValidateNested } from 'class-validator';

export class PreviewItemsReleaseDto extends PurchaseItemIdsDto {
  // The sites the items are for and those of ours that may supply them
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SiteTaxContextDto)
  siteTaxContexts: SiteTaxContextDto[];
}
