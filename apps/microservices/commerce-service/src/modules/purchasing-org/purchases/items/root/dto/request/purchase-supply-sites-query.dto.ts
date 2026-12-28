import { ArrayNotEmpty, IsArray, IsUUID, ValidateIf } from 'class-validator';

// What to name the sites of: a whole purchase, items wherever they are, or allocations
export class PurchaseSupplySitesQueryDto {
  @ValidateIf((query: PurchaseSupplySitesQueryDto) => !query.purchaseItemIds && !query.allocationIds)
  @IsUUID('7')
  purchaseId?: string;

  @ValidateIf((query: PurchaseSupplySitesQueryDto) => query.purchaseItemIds !== undefined)
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('7', { each: true })
  purchaseItemIds?: string[];

  @ValidateIf((query: PurchaseSupplySitesQueryDto) => query.allocationIds !== undefined)
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('7', { each: true })
  allocationIds?: string[];
}
