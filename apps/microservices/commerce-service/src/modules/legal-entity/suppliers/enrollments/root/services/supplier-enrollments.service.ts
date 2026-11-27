import { LocationsDomainService } from '@domain/locations/services/locations.service';
import type { EnrollmentPurchasingSettingsDto } from '@domain/supplier-enrollments/dto/request/enrollment-purchasing-settings.dto';
import type { UpdateEnrollmentPurchasingDto } from '@domain/supplier-enrollments/dto/request/update-enrollment-purchasing.dto';
import { SupplierEnrollmentsDomainService } from '@domain/supplier-enrollments/services/supplier-enrollments.service';
import { Injectable } from '@nestjs/common';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { LeCreateSupplierEnrollmentDto } from '../dto/request/le-create-supplier-enrollment.dto';

// Enrollments at the legal entity: the purchasing settings name locations, which live in the locations domain, so their
// site is checked here before the enrollment domain applies its own rules
@Injectable()
export class LeSupplierEnrollmentsService {
  constructor(
    private readonly enrollments: SupplierEnrollmentsDomainService,
    private readonly locations: LocationsDomainService,
  ) {}

  // Enrolls a supplier at a site with its purchasing settings once the locations they name are at that site
  async create(dto: LeCreateSupplierEnrollmentDto, leCurrencyCode: string): Promise<CreateResponseDto<{ id: string }>> {
    const { siteId, purchasing, ...enrollment } = dto;
    await this.assertLocationsAtSite(purchasing, siteId);
    return this.enrollments.create(enrollment, siteId, { settings: purchasing, leCurrencyCode });
  }

  // Sets an enrollment's purchasing settings once the locations it names are at the enrollment's site
  async updatePurchasing(dto: UpdateEnrollmentPurchasingDto, leCurrencyCode: string): Promise<SuccessResponseDto> {
    await this.assertLocationsAtSite(dto, dto.siteId);
    return this.enrollments.updatePurchasing(dto, leCurrencyCode);
  }

  private async assertLocationsAtSite(settings: EnrollmentPurchasingSettingsDto, siteId: string): Promise<void> {
    if (settings.quarantineLocationId) {
      await this.locations.assertAtSite(settings.quarantineLocationId, 'quarantineLocationId', siteId);
    }
  }
}
