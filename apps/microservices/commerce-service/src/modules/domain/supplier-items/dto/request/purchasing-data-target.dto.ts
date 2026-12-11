import { IsUUID, ValidateIf } from 'class-validator';

// A supplier item at one level of the purchasing org: one of its sites, or every site
export class PurchasingDataTargetDto {
  @IsUUID('7')
  supplierItemId: string;

  // One of the purchasing org's sites; null for every site
  @ValidateIf((_, value) => value !== null)
  @IsUUID('7')
  siteId: string | null;
}
