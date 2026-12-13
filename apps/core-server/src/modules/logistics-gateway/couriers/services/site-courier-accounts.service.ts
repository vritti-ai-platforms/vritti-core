import {
  LogisticsProviderAccountStatusValues,
  logisticsProviderAccountStatus,
} from '@domain/logistics-provider-account/logistics-provider-account-status';
import {
  type LogisticsProviderAccountDetail,
  LogisticsProviderAccountDomainRepository,
} from '@domain/logistics-provider-account/repositories/logistics-provider-account.repository';
import { LogisticsProviderAssignmentDomainService } from '@domain/logistics-provider-assignment/services/logistics-provider-assignment.service';
import { Injectable } from '@nestjs/common';

export interface CourierSite {
  id: string;
  legalEntityId: string | null;
}

@Injectable()
export class SiteCourierAccountsService {
  constructor(
    private readonly assignmentService: LogisticsProviderAssignmentDomainService,
    private readonly accountRepository: LogisticsProviderAccountDomainRepository,
  ) {}

  // Returns the verified accounts behind the site's couriers, in the order the site's settings list them
  async findActiveForSite(site: CourierSite): Promise<LogisticsProviderAccountDetail[]> {
    const assignments = await this.assignmentService.effectiveForSite(site.id, site.legalEntityId);
    if (assignments.length === 0) return [];
    const accounts = await this.accountRepository.findAllDetails();
    return assignments.flatMap((assignment) => {
      const account = accounts.find((candidate) => candidate.id === assignment.logisticsProviderAccountId);
      if (!account) return [];
      return logisticsProviderAccountStatus(account) === LogisticsProviderAccountStatusValues.ACTIVE ? [account] : [];
    });
  }
}
