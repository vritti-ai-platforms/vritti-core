import type { SitePurchasingSettings } from '@/db/schema';
import type { SitePurchasingSettingsRow } from '../../repositories/site-purchasing-settings.repository';

export class SitePurchasingSettingsDto {
  siteId: string;
  supplierItemsRequired: boolean;
  updateSupplierItemsFromOrders: boolean;
  quarantineLocationId: string | null;
  quarantineLocationName: string | null;

  // Shapes a site's purchasing rules
  static from(entity: SitePurchasingSettings | SitePurchasingSettingsRow): SitePurchasingSettingsDto {
    const dto = new SitePurchasingSettingsDto();
    dto.siteId = entity.siteId;
    dto.supplierItemsRequired = entity.supplierItemsRequired;
    dto.updateSupplierItemsFromOrders = entity.updateSupplierItemsFromOrders;
    dto.quarantineLocationId = entity.quarantineLocationId ?? null;
    dto.quarantineLocationName = 'quarantineLocationName' in entity ? entity.quarantineLocationName : null;
    return dto;
  }

  // The rules of a site its purchasing org has not set any for: any supplier, nothing recorded from its orders
  static defaults(siteId: string): SitePurchasingSettingsDto {
    const dto = new SitePurchasingSettingsDto();
    dto.siteId = siteId;
    dto.supplierItemsRequired = false;
    dto.updateSupplierItemsFromOrders = false;
    dto.quarantineLocationId = null;
    dto.quarantineLocationName = null;
    return dto;
  }
}
