import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID } from 'class-validator';

export class AddCatalogListingsDto {
  @IsUUID('7')
  catalogId: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @IsUUID('7', { each: true })
  offeringVariantIds: string[];
}

export class AddCatalogCategoryListingsDto {
  @IsUUID('7')
  catalogId: string;

  @IsUUID('7')
  categoryId: string;
}

export class AddAllCatalogListingsDto {
  @IsUUID('7')
  catalogId: string;
}
