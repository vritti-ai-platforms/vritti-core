import type { CourierAccountDto } from '@domain/provider-accounts/dto/entity/courier-account.dto';
import { ProviderAccountsDomainService } from '@domain/provider-accounts/services/provider-accounts.service';
import { ProviderAssignmentsDomainService } from '@domain/provider-assignments/services/provider-assignments.service';
import { Injectable } from '@nestjs/common';
import type { SiteCouriersDto } from '../dto/request/site-couriers.dto';

@Injectable()
export class CouriersRootService {
  constructor(
    private readonly assignments: ProviderAssignmentsDomainService,
    private readonly accounts: ProviderAccountsDomainService,
  ) {}

  // Returns the verified accounts behind the site's couriers, in the order the site's settings list them
  async forSite(dto: SiteCouriersDto): Promise<CourierAccountDto[]> {
    const assignments = await this.assignments.effectiveForSite(dto.siteId, dto.legalEntityId ?? null);
    if (assignments.length === 0) return [];
    return this.accounts.findActiveByIds(
      assignments.flatMap((assignment) =>
        assignment.logisticsProviderAccountId ? [assignment.logisticsProviderAccountId] : [],
      ),
    );
  }
}
