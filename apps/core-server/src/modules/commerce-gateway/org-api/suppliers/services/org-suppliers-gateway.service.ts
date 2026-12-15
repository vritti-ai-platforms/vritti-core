import { type PurchaseType, PurchaseTypeValues } from '@commerce/purchases/constants/purchase.constants';
import type { CreateOrgSupplierLeEnrollmentDto } from '@commerce/supplier-le-enrollments/dto/request/create-org-supplier-le-enrollment.dto';
import type { UpdateSupplierLeEnrollmentDto } from '@commerce/supplier-le-enrollments/dto/request/update-supplier-le-enrollment.dto';
import type { CreatedSupplierLeEnrollmentResponseDto } from '@commerce/supplier-le-enrollments/dto/response/created-supplier-le-enrollment-response.dto';
import type { OrgSupplierLeEnrollmentResponseDto } from '@commerce/supplier-le-enrollments/dto/response/org-supplier-le-enrollment-response.dto';
import type { OrgSupplierLeEnrollmentTableResponseDto } from '@commerce/supplier-le-enrollments/dto/response/org-supplier-le-enrollment-table-response.dto';
import type { CreateOrgSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/create-org-supplier-po-enrollment.dto';
import type { UpdateSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/update-supplier-po-enrollment.dto';
import type { CreatedSupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/created-supplier-po-enrollment-response.dto';
import type { SupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-response.dto';
import type { SupplierPoEnrollmentTableResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-table-response.dto';
import type { AddOrgSupplierItemDto } from '@commerce/suppliers/dto/request/add-org-supplier-item.dto';
import type { BulkSetSupplierActiveDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-active.dto';
import type { BulkSetSupplierItemDefaultLeadTimeDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-item-default-lead-time.dto';
import type { BulkSetSupplierItemMinOrderDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-item-min-order.dto';
import type { CreateInternalSupplierDto } from '@commerce/suppliers/dto/request/create-internal-supplier.dto';
import type { CreateSupplierDto } from '@commerce/suppliers/dto/request/create-supplier.dto';
import type { UpdateSupplierDto } from '@commerce/suppliers/dto/request/update-supplier.dto';
import type { UpdateSupplierItemDto } from '@commerce/suppliers/dto/request/update-supplier-item.dto';
import type { CreatedSupplierResponseDto } from '@commerce/suppliers/dto/response/created-supplier-response.dto';
import type { SupplierCountsResponseDto } from '@commerce/suppliers/dto/response/supplier-counts-response.dto';
import type { SupplierItemResponseDto } from '@commerce/suppliers/dto/response/supplier-item-response.dto';
import type { SupplierItemTableResponseDto } from '@commerce/suppliers/dto/response/supplier-item-table-response.dto';
import type { SupplierItemTableRowResponseDto } from '@commerce/suppliers/dto/response/supplier-item-table-row-response.dto';
import type { SupplierResponseDto } from '@commerce/suppliers/dto/response/supplier-response.dto';
import type { SupplierTableResponseDto } from '@commerce/suppliers/dto/response/supplier-table-response.dto';
import { LegalEntityDomainService } from '@domain/legal-entity/services/legal-entity.service';
import { PurchasingOrganizationDomainService } from '@domain/purchasing-organization/services/purchasing-organization.service';
import { SiteDomainService } from '@domain/site/services/site.service';
import { UserDomainService } from '@domain/user/services/user.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

type UnnamedLegalEntityRecord = Omit<OrgSupplierLeEnrollmentResponseDto, 'legalEntityName'> & {
  purchasingOrganizationIds: string[];
};

type UnnamedPurchasingOrgRecord = Omit<
  SupplierPoEnrollmentResponseDto,
  'approverNames' | 'purchasingOrganizationName' | 'supplyingSite'
>;

type UnnamedSupplier = Omit<SupplierResponseDto, 'supplyingSite'>;

@Injectable()
export class OrgSuppliersGatewayService {
  private readonly logger = new Logger(OrgSuppliersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly userService: UserDomainService,
    private readonly purchasingOrganizationService: PurchasingOrganizationDomainService,
    private readonly legalEntityService: LegalEntityDomainService,
    private readonly siteService: SiteDomainService,
  ) {}

  // Creates a supplier of the organization
  create(dto: CreateSupplierDto): Promise<CreateResponseDto<CreatedSupplierResponseDto>> {
    this.logger.log(`org.suppliers.create — partyId: ${dto.partyId}, code: ${dto.code}`);
    return this.nats.send('commerce', 'org.suppliers.create', dto);
  }

  // Makes an active site of the organization an internal supplier, enrolled to supply by stock transfer in its legal
  // entity's currency in each active purchasing organization named
  async createInternal(
    dto: CreateInternalSupplierDto,
    orgId: string,
  ): Promise<CreateResponseDto<CreatedSupplierResponseDto>> {
    this.logger.log(`org.suppliers.createInternal — siteId: ${dto.siteId}`);
    const [site] = await this.siteService.findByIds(orgId, [dto.siteId]);
    if (!site) throw new NotFoundException('Site not found.');
    if (!site.isActive) {
      throw new BadRequestException({
        label: 'Site Inactive',
        detail: `"${site.name}" is inactive; activate it before it supplies the other sites.`,
        errors: [{ field: 'siteId', message: 'Inactive' }],
      });
    }
    const purchasingOrganizationIds = [...new Set(dto.purchasingOrganizationIds)];
    const [legalEntity] = await Promise.all([
      this.legalEntityService.findInOrgOrThrow(orgId, site.legalEntityId),
      ...purchasingOrganizationIds.map((id) => this.requireActivePurchasingOrg(id, orgId, 'purchasingOrganizationIds')),
    ]);
    return this.nats.send('commerce', 'org.suppliers.createInternal', {
      siteId: site.id,
      siteCode: site.code,
      legalEntityId: site.legalEntityId,
      currencyCode: legalEntity.currencyCode,
      purchasingOrganizationIds,
    });
  }

  // Adds an item the supplier sells
  addItem(supplierId: string, dto: AddOrgSupplierItemDto): Promise<CreateResponseDto<SupplierItemResponseDto>> {
    this.logger.log(`org.suppliers.items.add — supplierId: ${supplierId}, item: ${dto.inventoryItemId}`);
    return this.nats.send('commerce', 'org.suppliers.items.add', { ...dto, supplierId });
  }

  // Enrolls a supplier in an active purchasing organization of the org with its buying terms there
  async createPurchasingOrg(
    supplierId: string,
    dto: CreateOrgSupplierPoEnrollmentDto,
    orgId: string,
  ): Promise<CreateResponseDto<CreatedSupplierPoEnrollmentResponseDto>> {
    this.logger.log(
      `org.suppliers.poEnrollments.create — supplierId: ${supplierId}, purchasingOrganizationId: ${dto.purchasingOrganizationId}`,
    );
    await this.requireActivePurchasingOrg(dto.purchasingOrganizationId, orgId, 'purchasingOrganizationId');
    return this.nats.send('commerce', 'org.suppliers.poEnrollments.create', {
      ...dto,
      supplierId,
      ...(await this.supplyingCurrencyOf(supplierId, dto.purchaseType, orgId)),
    });
  }

  // Enrolls a supplier in an active legal entity of the org with its invoice and payment data there
  async createLegalEntity(
    supplierId: string,
    dto: CreateOrgSupplierLeEnrollmentDto,
    orgId: string,
  ): Promise<CreateResponseDto<CreatedSupplierLeEnrollmentResponseDto>> {
    this.logger.log(
      `org.suppliers.leEnrollments.create — supplierId: ${supplierId}, legalEntityId: ${dto.legalEntityId}`,
    );
    const legalEntity = await this.legalEntityService.findInOrgOrThrow(orgId, dto.legalEntityId);
    if (!legalEntity.isActive) {
      throw new BadRequestException({
        label: 'Legal Entity Inactive',
        detail: `"${legalEntity.name}" is inactive; activate it before enrolling suppliers in it.`,
        errors: [{ field: 'legalEntityId', message: 'Inactive' }],
      });
    }
    return this.nats.send('commerce', 'org.suppliers.leEnrollments.create', { ...dto, supplierId });
  }

  // Updates a supplier's code or notes
  update(id: string, dto: UpdateSupplierDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.update — id: ${id}`);
    return this.nats.send('commerce', 'org.suppliers.update', { ...dto, id });
  }

  // Updates a supplier item
  updateItem(supplierId: string, supplierItemId: string, dto: UpdateSupplierItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.items.update — id: ${supplierItemId}`);
    return this.nats.send('commerce', 'org.suppliers.items.update', { ...dto, supplierId, supplierItemId });
  }

  // Replaces a supplier's buying terms in a purchasing organization of the org
  async updatePurchasingOrg(
    supplierId: string,
    purchasingOrganizationId: string,
    dto: UpdateSupplierPoEnrollmentDto,
    orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.poEnrollments.update — supplierId: ${supplierId}, purchasingOrganizationId: ${purchasingOrganizationId}`,
    );
    return this.nats.send('commerce', 'org.suppliers.poEnrollments.update', {
      ...dto,
      supplierId,
      purchasingOrganizationId,
      ...(await this.supplyingCurrencyOf(supplierId, dto.purchaseType, orgId)),
    });
  }

  // Updates a supplier's default payment term, payment method and pay-to account in a legal entity of the org
  updateLegalEntity(
    supplierId: string,
    legalEntityId: string,
    dto: UpdateSupplierLeEnrollmentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.leEnrollments.update — supplierId: ${supplierId}, legalEntityId: ${legalEntityId}`);
    return this.nats.send('commerce', 'org.suppliers.leEnrollments.update', { ...dto, supplierId, legalEntityId });
  }

  // Activates or deactivates a supplier in a purchasing organization of the org
  setPurchasingOrgActive(
    supplierId: string,
    purchasingOrganizationId: string,
    isActive: boolean,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.poEnrollments.setActive — supplierId: ${supplierId}, purchasingOrganizationId: ${purchasingOrganizationId}, isActive: ${isActive}`,
    );
    return this.nats.send('commerce', 'org.suppliers.poEnrollments.setActive', {
      supplierId,
      purchasingOrganizationId,
      isActive,
    });
  }

  // Blocks or unblocks buying from a supplier in a purchasing organization of the org
  setPurchasingOrgPurchasingBlocked(
    supplierId: string,
    purchasingOrganizationId: string,
    purchasingBlocked: boolean,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.poEnrollments.setPurchasingBlocked — supplierId: ${supplierId}, purchasingOrganizationId: ${purchasingOrganizationId}, purchasingBlocked: ${purchasingBlocked}`,
    );
    return this.nats.send('commerce', 'org.suppliers.poEnrollments.setPurchasingBlocked', {
      supplierId,
      purchasingOrganizationId,
      purchasingBlocked,
    });
  }

  // Activates or deactivates a supplier in a legal entity of the org
  setLegalEntityActive(supplierId: string, legalEntityId: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.leEnrollments.setActive — supplierId: ${supplierId}, legalEntityId: ${legalEntityId}, isActive: ${isActive}`,
    );
    return this.nats.send('commerce', 'org.suppliers.leEnrollments.setActive', { supplierId, legalEntityId, isActive });
  }

  // Blocks or unblocks posting a supplier's invoices in a legal entity of the org
  setLegalEntityPostingBlocked(
    supplierId: string,
    legalEntityId: string,
    postingBlocked: boolean,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.leEnrollments.setPostingBlocked — supplierId: ${supplierId}, legalEntityId: ${legalEntityId}, postingBlocked: ${postingBlocked}`,
    );
    return this.nats.send('commerce', 'org.suppliers.leEnrollments.setPostingBlocked', {
      supplierId,
      legalEntityId,
      postingBlocked,
    });
  }

  // Blocks or unblocks payments to a supplier in a legal entity of the org
  setLegalEntityPaymentBlocked(
    supplierId: string,
    legalEntityId: string,
    paymentBlocked: boolean,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.leEnrollments.setPaymentBlocked — supplierId: ${supplierId}, legalEntityId: ${legalEntityId}, paymentBlocked: ${paymentBlocked}`,
    );
    return this.nats.send('commerce', 'org.suppliers.leEnrollments.setPaymentBlocked', {
      supplierId,
      legalEntityId,
      paymentBlocked,
    });
  }

  // Activates or deactivates a supplier
  setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.setActive — id: ${id}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'org.suppliers.setActive', { id, isActive });
  }

  // Activates or deactivates several suppliers at once
  bulkSetActive(dto: BulkSetSupplierActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.bulkSetActive — ${dto.ids.length} selected, isActive: ${dto.isActive}`);
    return this.nats.send('commerce', 'org.suppliers.bulkSetActive', { ids: dto.ids, isActive: dto.isActive });
  }

  // Blocks or unblocks buying from a supplier in every purchasing organization
  setPurchasingBlocked(id: string, purchasingBlocked: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.setPurchasingBlocked — id: ${id}, purchasingBlocked: ${purchasingBlocked}`);
    return this.nats.send('commerce', 'org.suppliers.setPurchasingBlocked', { id, purchasingBlocked });
  }

  // Blocks or unblocks posting a supplier's invoices and payments in every legal entity
  setPostingBlocked(id: string, postingBlocked: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.setPostingBlocked — id: ${id}, postingBlocked: ${postingBlocked}`);
    return this.nats.send('commerce', 'org.suppliers.setPostingBlocked', { id, postingBlocked });
  }

  // Sets (or clears) the minimum order of several supplier items
  bulkSetItemMinOrder(supplierId: string, dto: BulkSetSupplierItemMinOrderDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.items.bulkSetMinOrder — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'org.suppliers.items.bulkSetMinOrder', {
      supplierId,
      supplierItemIds: dto.supplierItemIds,
      minOrderQuantity: dto.minOrderQuantity ?? null,
    });
  }

  // Sets the default lead time of several supplier items
  bulkSetItemDefaultLeadTime(
    supplierId: string,
    dto: BulkSetSupplierItemDefaultLeadTimeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.items.bulkSetDefaultLeadTime — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'org.suppliers.items.bulkSetDefaultLeadTime', {
      supplierId,
      supplierItemIds: dto.supplierItemIds,
      defaultLeadTimeDays: dto.defaultLeadTimeDays,
    });
  }

  // Returns a supplier with its party, registrations, licenses, extension counts and, for an internal one, its site
  async findById(id: string, orgId: string): Promise<SupplierResponseDto> {
    this.logger.log(`org.suppliers.findById — id: ${id}`);
    const supplier = await this.nats.send<UnnamedSupplier>('commerce', 'org.suppliers.findById', { id });
    const [named] = await this.ownerNames.withSupplyingSites(orgId, [supplier]);
    return named;
  }

  // Returns the organization's suppliers, an internal one's site named, with the caller's stored table state
  async findForTable(userId: string, orgId: string): Promise<SupplierTableResponseDto> {
    this.logger.log('org.suppliers.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-org-suppliers');
    const { result, count } = await this.nats.send<{ result: UnnamedSupplier[]; count: number }>(
      'commerce',
      'org.suppliers.table',
      state,
    );
    return { result: await this.ownerNames.withSupplyingSites(orgId, result), count, state, activeViewId };
  }

  // The purchasing orgs a supplier is enrolled in, with its buying terms in each, each purchasing org and approver named
  async findPurchasingOrgsTable(
    supplierId: string,
    userId: string,
    orgId: string,
  ): Promise<SupplierPoEnrollmentTableResponseDto> {
    this.logger.log(`org.suppliers.poEnrollments.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-org-supplier-${supplierId}-po-enrollments`,
    );
    const { result, count } = await this.nats.send<{ result: UnnamedPurchasingOrgRecord[]; count: number }>(
      'commerce',
      'org.suppliers.poEnrollments.table',
      { supplierId, ...state },
    );
    const [named, names] = await Promise.all([
      this.ownerNames
        .withPurchasingOrgNames(orgId, result)
        .then((rows) => this.ownerNames.withSupplyingSites(orgId, rows)),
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

  // Returns a supplier's items with the caller's stored table state
  async findItemsTable(supplierId: string, userId: string): Promise<SupplierItemTableResponseDto> {
    this.logger.log(`org.suppliers.items.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-org-supplier-${supplierId}-items`,
    );
    const { result, count } = await this.nats.send<{ result: SupplierItemTableRowResponseDto[]; count: number }>(
      'commerce',
      'org.suppliers.items.table',
      { supplierId, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // The legal entities a supplier is enrolled in, with its invoice and payment data in each, each legal entity named
  async findLegalEntitiesTable(
    supplierId: string,
    userId: string,
    orgId: string,
  ): Promise<OrgSupplierLeEnrollmentTableResponseDto> {
    this.logger.log(`org.suppliers.leEnrollments.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-org-supplier-${supplierId}-le-enrollments`,
    );
    const { result, count } = await this.nats.send<{ result: UnnamedLegalEntityRecord[]; count: number }>(
      'commerce',
      'org.suppliers.leEnrollments.table',
      { supplierId, ...state },
    );
    const named = await this.ownerNames.withLegalEntityNames(orgId, result);
    return {
      result: named.map(({ purchasingOrganizationIds: _purchasingOrganizationIds, ...row }) => row),
      count,
      state,
      activeViewId,
    };
  }

  // Counts a supplier's items, people, purchasing orgs and legal entities
  findCounts(id: string): Promise<SupplierCountsResponseDto> {
    this.logger.log(`org.suppliers.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'org.suppliers.findCounts', { id });
  }

  // Deletes a supplier nothing references
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.suppliers.delete', { id });
  }

  // Removes an item from a supplier
  unlinkItem(supplierId: string, supplierItemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.items.unlink — supplierId: ${supplierId}, id: ${supplierItemId}`);
    return this.nats.send('commerce', 'org.suppliers.items.unlink', { supplierId, supplierItemId });
  }

  // Loads an active purchasing organization of the org, refusing one of another org or an inactive one
  private async requireActivePurchasingOrg(id: string, orgId: string, field: string): Promise<void> {
    const purchasingOrganization = await this.purchasingOrganizationService.findById(id);
    if (purchasingOrganization.organizationId !== orgId) {
      throw new NotFoundException('Purchasing organization not found.');
    }
    if (!purchasingOrganization.isActive) {
      throw new BadRequestException({
        label: 'Purchasing Org Inactive',
        detail: `"${purchasingOrganization.name}" is inactive; activate it before enrolling suppliers in it.`,
        errors: [{ field, message: 'Inactive' }],
      });
    }
  }

  // The currency an internal supplier transfers in — its site's legal entity's — for terms set to a stock transfer, so
  // commerce-service can hold them to it; nothing for any other purchase type or an outside supplier
  private async supplyingCurrencyOf(
    supplierId: string,
    purchaseType: PurchaseType,
    orgId: string,
  ): Promise<{ supplyingCurrencyCode?: string }> {
    if (purchaseType !== PurchaseTypeValues.STOCK_TRANSFER) return {};
    const { legalEntityId } = await this.nats.send<{ legalEntityId: string | null }>(
      'commerce',
      'org.suppliers.findSupplyingLegalEntity',
      { id: supplierId },
    );
    if (legalEntityId === null) return {};
    const legalEntity = await this.legalEntityService.findInOrgOrThrow(orgId, legalEntityId);
    return { supplyingCurrencyCode: legalEntity.currencyCode };
  }
}
