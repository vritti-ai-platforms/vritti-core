import type { CreateSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/create-supplier-po-enrollment.dto';
import type { UpdateSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/update-supplier-po-enrollment.dto';
import type { CreatedSupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/created-supplier-po-enrollment-response.dto';
import type { SupplierPoEnrollmentCountsResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-counts-response.dto';
import type { SupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-response.dto';
import type { SupplierPoEnrollmentTableResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-table-response.dto';
import type { SupplierSitePaymentTermResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-site-payment-term-response.dto';
import { LegalEntityDomainService } from '@domain/legal-entity/services/legal-entity.service';
import { UserDomainService } from '@domain/user/services/user.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

type UnnamedPurchasingOrgRecord = Omit<SupplierPoEnrollmentResponseDto, 'approverNames' | 'supplyingSite'>;

@Injectable()
export class PoSuppliersGatewayService {
  private readonly logger = new Logger(PoSuppliersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly userService: UserDomainService,
    private readonly ownerNames: OwnerNameService,
    private readonly legalEntityService: LegalEntityDomainService,
  ) {}

  // Enrolls a supplier in the session purchasing organization with its buying terms
  async create(
    supplierId: string,
    dto: CreateSupplierPoEnrollmentDto,
    orgId: string,
  ): Promise<CreateResponseDto<CreatedSupplierPoEnrollmentResponseDto>> {
    this.logger.log(`po.suppliers.create — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'po.suppliers.create', {
      ...dto,
      supplierId,
      ...(await this.supplyingCurrencyOf(supplierId, orgId)),
    });
  }

  // Replaces a supplier's buying terms in the purchasing organization
  async update(supplierId: string, dto: UpdateSupplierPoEnrollmentDto, orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.update — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'po.suppliers.update', {
      ...dto,
      supplierId,
      ...(await this.supplyingCurrencyOf(supplierId, orgId)),
    });
  }

  // Blocks or unblocks buying from a supplier in the purchasing organization
  setPurchasingBlocked(supplierId: string, purchasingBlocked: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.setPurchasingBlocked — supplierId: ${supplierId}, ${purchasingBlocked}`);
    return this.nats.send('commerce', 'po.suppliers.setPurchasingBlocked', { supplierId, purchasingBlocked });
  }

  // Activates or deactivates a supplier in the purchasing organization
  setActive(supplierId: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.setActive — supplierId: ${supplierId}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'po.suppliers.setActive', { supplierId, isActive });
  }

  // Sets the payment term one receiving site's orders carry when one of our own sites supplies it
  setSitePaymentTerm(supplierId: string, siteId: string, paymentTermId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.setSitePaymentTerm — supplierId: ${supplierId}, siteId: ${siteId}`);
    return this.nats.send('commerce', 'po.suppliers.setSitePaymentTerm', { supplierId, siteId, paymentTermId });
  }

  // Returns a supplier's buying terms in the purchasing organization with its approvers named
  async findById(supplierId: string, orgId: string): Promise<SupplierPoEnrollmentResponseDto> {
    this.logger.log(`po.suppliers.findById — supplierId: ${supplierId}`);
    const record = await this.nats.send<UnnamedPurchasingOrgRecord>('commerce', 'po.suppliers.findById', {
      supplierId,
    });
    const [named] = await this.ownerNames.withSupplyingSites(orgId, [record]);
    return { ...named, approverNames: await this.approverNames(orgId, record.approverUserIds) };
  }

  // Returns the suppliers enrolled in the purchasing organization, with server-stored table state
  async findForTable(userId: string, orgId: string): Promise<SupplierPoEnrollmentTableResponseDto> {
    this.logger.log('po.suppliers.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-po-suppliers');
    const { result, count } = await this.nats.send<{ result: UnnamedPurchasingOrgRecord[]; count: number }>(
      'commerce',
      'po.suppliers.table',
      state,
    );
    const [named, names] = await Promise.all([
      this.ownerNames.withSupplyingSites(orgId, result),
      this.userService.findNamesByIds(
        orgId,
        result.flatMap((row) => row.approverUserIds),
      ),
    ]);
    return {
      result: named.map((row) => ({
        ...row,
        approverNames: row.approverUserIds.flatMap((id) => names.get(id) ?? []),
      })),
      count,
      state,
      activeViewId,
    };
  }

  // Counts a supplier's items, and its prices, sourcing rules and quotations in the purchasing organization
  findCounts(supplierId: string): Promise<SupplierPoEnrollmentCountsResponseDto> {
    this.logger.log(`po.suppliers.findCounts — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'po.suppliers.findCounts', { supplierId });
  }

  // Returns the receiving sites with a payment term of their own for what one of our own sites supplies, named
  async findSitePaymentTerms(supplierId: string, orgId: string): Promise<SupplierSitePaymentTermResponseDto[]> {
    this.logger.log(`po.suppliers.findSitePaymentTerms — supplierId: ${supplierId}`);
    const terms = await this.nats.send<Omit<SupplierSitePaymentTermResponseDto, 'siteName' | 'siteCode'>[]>(
      'commerce',
      'po.suppliers.findSitePaymentTerms',
      { supplierId },
    );
    return this.ownerNames.withSiteNames(orgId, terms);
  }

  // Removes a supplier from the purchasing organization
  delete(supplierId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.delete — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'po.suppliers.delete', { supplierId });
  }

  // Removes a receiving site's own payment term
  deleteSitePaymentTerm(supplierId: string, siteId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.deleteSitePaymentTerm — supplierId: ${supplierId}, siteId: ${siteId}`);
    return this.nats.send('commerce', 'po.suppliers.deleteSitePaymentTerm', { supplierId, siteId });
  }

  // The currency one of our own sites supplies in — its legal entity's — so commerce-service can hold its terms to it;
  // nothing for an outside supplier
  private async supplyingCurrencyOf(supplierId: string, orgId: string): Promise<{ supplyingCurrencyCode?: string }> {
    const { legalEntityId } = await this.nats.send<{ legalEntityId: string | null }>(
      'commerce',
      'po.suppliers.findSupplyingLegalEntity',
      { supplierId },
    );
    if (legalEntityId === null) return {};
    const legalEntity = await this.legalEntityService.findInOrgOrThrow(orgId, legalEntityId);
    return { supplyingCurrencyCode: legalEntity.currencyCode };
  }

  // Names the given approvers in their order
  private async approverNames(orgId: string, userIds: string[]): Promise<string[]> {
    if (userIds.length === 0) return [];
    const names = await this.userService.findNamesByIds(orgId, userIds);
    return userIds.flatMap((id) => names.get(id) ?? []);
  }
}
