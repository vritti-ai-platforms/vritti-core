import { IsUUID } from 'class-validator';
import { IsWorkspaceSite } from '@/security/validators/is-workspace-site.validator';

export class InventoryItemSiteParamsDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  @IsWorkspaceSite()
  siteId: string;
}
