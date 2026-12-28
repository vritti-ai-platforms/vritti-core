import { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { Type } from 'class-transformer';
import { IsArray, IsUUID, ValidateNested } from 'class-validator';

export class InternalPurchaseOrderDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  siteId: string;

  // The site of ours the PO is to
  @IsUUID('7')
  supplyingSiteId: string;
}

export class PurchaseOrderSupplyTotalsQueryDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InternalPurchaseOrderDto)
  orders: InternalPurchaseOrderDto[];

  // Both sites of every PO given
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SiteTaxContextDto)
  siteTaxContexts: SiteTaxContextDto[];
}
