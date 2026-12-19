import { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { CreateInternalSupplierDto } from '@domain/suppliers/dto/request/create-internal-supplier.dto';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OrgInternalSuppliersService {
  constructor(
    private readonly suppliersService: SuppliersDomainService,
    private readonly partiesService: PartiesDomainService,
  ) {}

  // Makes one of our sites an internal supplier under the site's code, its party the company picked, which must be the
  // site's legal entity's; purchasing orgs enroll it afterwards like any supplier
  async createInternal(dto: CreateInternalSupplierDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    const { siteCode, legalEntityId, ...fields } = dto;
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    if (partyId !== fields.partyId) {
      throw new BadRequestException({
        label: "Not the Company's Site",
        detail: "The site belongs to another legal entity than the company picked; pick one of the company's sites.",
        errors: [{ field: 'siteId', message: 'Not a site of this company' }],
      });
    }
    const supplier = await this.suppliersService.createInternal({ ...fields, code: siteCode });
    return {
      success: true,
      message: `Site "${supplier.code}" now supplies the other sites by stock transfer.`,
      data: { id: supplier.id, code: supplier.code },
    };
  }
}
