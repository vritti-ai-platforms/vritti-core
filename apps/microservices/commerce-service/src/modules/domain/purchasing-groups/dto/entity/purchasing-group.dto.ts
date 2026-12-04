import type { PurchasingGroupWithUsage } from '../../repositories/purchasing-groups.repository';

export class PurchasingGroupDto {
  id: string;
  code: string;
  name: string;
  email: string | null;
  phone: string | null;
  isDefault: boolean;
  isActive: boolean;
  siteItemCount: number;
  purchaseItemCount: number;
  purchaseOrderCount: number;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;

  // Maps a purchasing group and what uses it to a DTO; the default group and a used one cannot be deleted
  static from(entity: PurchasingGroupWithUsage): PurchasingGroupDto {
    const dto = new PurchasingGroupDto();
    dto.id = entity.id;
    dto.code = entity.code;
    dto.name = entity.name;
    dto.email = entity.email ?? null;
    dto.phone = entity.phone ?? null;
    dto.isDefault = entity.isDefault;
    dto.isActive = entity.isActive;
    dto.siteItemCount = Number(entity.siteItemCount);
    dto.purchaseItemCount = Number(entity.purchaseItemCount);
    dto.purchaseOrderCount = Number(entity.purchaseOrderCount);
    dto.canDelete = !entity.isDefault && dto.siteItemCount + dto.purchaseItemCount + dto.purchaseOrderCount === 0;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
