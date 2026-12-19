import { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { Type } from 'class-transformer';
import { IsOptional, IsUUID, ValidateNested } from 'class-validator';

// The two sites of a PO to one of our own sites: the site it is for and the site that supplies it
export class InternalSupplySitesDto {
  @ValidateNested()
  @Type(() => SiteTaxContextDto)
  receivingSite: SiteTaxContextDto;

  @ValidateNested()
  @Type(() => SiteTaxContextDto)
  supplyingSite: SiteTaxContextDto;
}

export class SendPurchaseOrderDto {
  @IsUUID('7')
  id: string;

  // Given when the PO's supplier is one of our sites, which confirming it places an order at
  @IsOptional()
  @ValidateNested()
  @Type(() => InternalSupplySitesDto)
  internalSupply?: InternalSupplySitesDto;
}
