import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class AddCatalogListingsDto {
  @ApiProperty({ type: [String], description: 'Active variants to list' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @IsUUID('7', { each: true })
  offeringVariantIds: string[];

  @ApiPropertyOptional({ description: 'List them at this MRP; left out, each listing covers any MRP' })
  @IsOptional()
  @IsUUID('7')
  inventoryItemMrpId?: string;
}

export class AddCatalogCategoryListingsDto {
  @ApiProperty({ description: 'Every active variant of this category is listed' })
  @IsUUID('7')
  categoryId: string;
}

export class SetCatalogListingActiveDto {
  @ApiProperty()
  @IsBoolean()
  isActive: boolean;
}

export class SetCatalogListingDeliveringSiteDto {
  @ApiPropertyOptional({ description: 'A delivering site of the sales organization; left out to clear it' })
  @IsOptional()
  @IsUUID('7')
  deliveringSiteId?: string;
}

export class BulkRemoveCatalogListingsDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @IsUUID('7', { each: true })
  ids: string[];
}
