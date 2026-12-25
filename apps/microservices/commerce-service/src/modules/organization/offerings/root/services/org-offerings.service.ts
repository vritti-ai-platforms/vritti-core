import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import type { UpdateOfferingDto } from '@domain/offerings/dto/request/update-offering.dto';
import { OfferingsDomainService } from '@domain/offerings/services/offerings.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OrgOfferingsService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly offerings: OfferingsDomainService,
    private readonly variants: OfferingVariantsDomainService,
  ) {}

  // Updates an offering; a move to another category changes the properties it has, so its variants' facets are rebuilt
  update(dto: UpdateOfferingDto): Promise<SuccessResponseDto> {
    const { id, ...data } = dto;
    return this.database.runInTransaction(async () => {
      const result = await this.offerings.update(id, data);
      if (data.categoryId !== undefined) await this.variants.refreshFacetsOfOffering(id);
      return result;
    });
  }
}
