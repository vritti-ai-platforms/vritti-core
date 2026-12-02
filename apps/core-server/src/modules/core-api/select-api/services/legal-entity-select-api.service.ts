import { LegalEntityDomainService } from '@domain/legal-entity/services/legal-entity.service';
import { Injectable } from '@nestjs/common';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { SelectModeQueryOf, SelectQueryResult } from '@vritti/api-sdk/select';
import { LEGAL_ENTITY_SELECT_MODES, LegalEntitySelectModeValues } from '../dto/legal-entity-select-query.dto';

@Injectable()
export class LegalEntitySelectApiService {
  constructor(
    private readonly legalEntityService: LegalEntityDomainService,
    private readonly nats: NatsClientService,
  ) {}

  // The organization's legal entities as select options, in the request's mode: plain lists them all,
  // notEnrolledForSupplier leaves out those the supplier is already enrolled in — the ones it can still be added to
  async findForSelect(query: SelectModeQueryOf<typeof LEGAL_ENTITY_SELECT_MODES>): Promise<SelectQueryResult> {
    switch (query.mode) {
      case LegalEntitySelectModeValues.NOT_ENROLLED_FOR_SUPPLIER: {
        const { supplierId, ...options } = query;
        const enrolledIds = await this.nats.send<string[]>('commerce', 'org.suppliers.leEnrollments.findIds', {
          supplierId,
        });
        const excludeIds = [options.excludeIds, ...enrolledIds].filter(Boolean).join(',');
        return this.legalEntityService.findForSelect({ ...options, excludeIds: excludeIds || undefined });
      }
      default:
        return this.legalEntityService.findForSelect(query);
    }
  }
}
