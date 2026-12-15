import { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { CreateSupplierPoEnrollmentDto } from '@domain/supplier-po-enrollments/dto/request/create-supplier-po-enrollment.dto';
import { SupplierPoEnrollmentsDomainService } from '@domain/supplier-po-enrollments/services/supplier-po-enrollments.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import type { CreateInternalSupplierDto } from '@domain/suppliers/dto/request/create-internal-supplier.dto';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseTypeValues } from '@/db/schema';

@Injectable()
export class OrgInternalSuppliersService {
  private readonly logger = new Logger(OrgInternalSuppliersService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly suppliersService: SuppliersDomainService,
    private readonly partiesService: PartiesDomainService,
    private readonly supplierPoEnrollmentsService: SupplierPoEnrollmentsDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
  ) {}

  // Makes one of our sites an internal supplier — its legal entity's party under the site's code — enrolled in each
  // purchasing org named to supply by stock transfer in the legal entity's currency, with no payment term
  async createInternal(dto: CreateInternalSupplierDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    const partyId = await this.partiesService.requireLegalEntityPartyId(dto.legalEntityId);
    const supplier = await this.database.runInTransaction(async () => {
      const created = await this.suppliersService.createInternal({ siteId: dto.siteId, code: dto.siteCode, partyId });
      const ordering = await this.supplierTermsService.resolveEnrollmentPicks(created.id, {});
      for (const purchasingOrganizationId of new Set(dto.purchasingOrganizationIds)) {
        await this.supplierPoEnrollmentsService.create(
          OrgInternalSuppliersService.transferTerms(created.id, dto.currencyCode),
          ordering,
          purchasingOrganizationId,
        );
      }
      return created;
    });
    this.logger.log(`Site ${dto.siteId} is internal supplier ${supplier.code}`);
    return {
      success: true,
      message: `Site "${supplier.code}" now supplies the other sites by stock transfer.`,
      data: { id: supplier.id, code: supplier.code },
    };
  }

  // The buying terms of an internal supplier in a purchasing org: a stock transfer in the legal entity's currency with
  // no payment term, approval, tolerances or order confirmation
  private static transferTerms(supplierId: string, currencyCode: string): CreateSupplierPoEnrollmentDto {
    return {
      supplierId,
      currencyCode,
      currencyCodes: [currencyCode],
      supplyingCurrencyCode: currencyCode,
      paymentTermId: null,
      purchaseType: PurchaseTypeValues.STOCK_TRANSFER,
      approvalEnabled: false,
      approverUserIds: [],
      approvalThreshold: null,
      qualityCheckEnabled: false,
      priceTolerancePct: 0,
      qtyTolerancePct: 0,
      amountTolerance: CurrencyAmountDto.from(0n, currencyCode),
      confirmationRequired: false,
    };
  }
}
