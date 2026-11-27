import { IsUUID } from 'class-validator';
import { IsLeSite } from '@/security/validators/is-le-site.validator';

export class SupplierBillingSiteParamsDto {
  @IsUUID('7')
  @IsLeSite()
  siteId: string;
}
