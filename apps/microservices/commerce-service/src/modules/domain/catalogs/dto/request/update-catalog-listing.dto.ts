import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class SetCatalogListingDeliveringSiteDto {
  @IsUUID('7')
  id: string;

  @IsOptional()
  @IsUUID('7')
  deliveringSiteId?: string;
}

export class SetCatalogListingActiveDto {
  @IsUUID('7')
  id: string;

  @IsBoolean()
  isActive: boolean;
}

export class BulkRemoveCatalogListingsDto {
  @IsUUID('7')
  catalogId: string;

  @IsUUID('7', { each: true })
  ids: string[];
}
