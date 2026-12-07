import { IsUUID } from 'class-validator';
import { IsWorkspaceSite } from '@/security/validators/is-workspace-site.validator';

export class SupplierBillingSiteParamsDto {
  @IsUUID('7')
  @IsWorkspaceSite()
  siteId: string;
}
