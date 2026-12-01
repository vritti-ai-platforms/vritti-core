import type { PurchasingGroupWithUsage } from '../../repositories/purchasing-groups.repository';

export class PurchasingGroupDto {
  id: string;
  code: string;
  name: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  siteItemCount: number;
  purchaseCount: number;
  purchaseItemCount: number;
  purchaseOrderCount: number;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;

  // Maps a purchasing group and what uses it to a DTO; a used group can only be deactivated
  static from(entity: PurchasingGroupWithUsage): PurchasingGroupDto {
    const dto = new PurchasingGroupDto();
    dto.id = entity.id;
    dto.code = entity.code;
    dto.name = entity.name;
    dto.email = entity.email ?? null;
    dto.phone = entity.phone ?? null;
    dto.isActive = entity.isActive;
    dto.siteItemCount = Number(entity.siteItemCount);
    dto.purchaseCount = Number(entity.purchaseCount);
    dto.purchaseItemCount = Number(entity.purchaseItemCount);
    dto.purchaseOrderCount = Number(entity.purchaseOrderCount);
    dto.canDelete = dto.siteItemCount + dto.purchaseCount + dto.purchaseItemCount + dto.purchaseOrderCount === 0;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
