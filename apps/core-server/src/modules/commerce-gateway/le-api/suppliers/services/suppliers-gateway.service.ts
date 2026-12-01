import type { CreateSupplierLegalEntityDto } from '@commerce/supplier-legal-entities/dto/request/create-supplier-legal-entity.dto';
import type { UpdateSupplierLegalEntityDto } from '@commerce/supplier-legal-entities/dto/request/update-supplier-legal-entity.dto';
import type { CreatedSupplierLegalEntityResponseDto } from '@commerce/supplier-legal-entities/dto/response/created-supplier-legal-entity-response.dto';
import type { SupplierLegalEntityResponseDto } from '@commerce/supplier-legal-entities/dto/response/supplier-legal-entity-response.dto';
import type { SupplierLegalEntityTableResponseDto } from '@commerce/supplier-legal-entities/dto/response/supplier-legal-entity-table-response.dto';
import type { SupplierPurchasingOrgResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/supplier-purchasing-org-response.dto';
import { UserDomainService } from '@domain/user/services/user.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

type UnnamedSupplierRecord = Omit<SupplierLegalEntityResponseDto, 'purchasingOrganizations'> & {
  purchasingOrganizationIds: string[];
};

type UnnamedPurchasingOrgRecord = Omit<
  SupplierPurchasingOrgResponseDto,
  'approverNames' | 'purchasingOrganizationName'
>;

@Injectable()
export class SuppliersGatewayService {
  private readonly logger = new Logger(SuppliersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly userService: UserDomainService,
  ) {}

  // Extends a supplier of the organization to the legal entity
  create(dto: CreateSupplierLegalEntityDto): Promise<CreateResponseDto<CreatedSupplierLegalEntityResponseDto>> {
    this.logger.log(`le.suppliers.create — supplierId: ${dto.supplierId}`);
    return this.nats.send('commerce', 'le.suppliers.create', dto);
  }

  // Updates a supplier's legal-entity data
  update(supplierId: string, dto: UpdateSupplierLegalEntityDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.update — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'le.suppliers.update', { ...dto, supplierId });
  }

  // Activates or deactivates a supplier in the legal entity
  setActive(supplierId: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.setActive — supplierId: ${supplierId}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'le.suppliers.setActive', { supplierId, isActive });
  }

  // Holds or releases payments to a supplier from the legal entity
  setPaymentBlocked(supplierId: string, paymentBlocked: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.setPaymentBlocked — supplierId: ${supplierId}, paymentBlocked: ${paymentBlocked}`);
    return this.nats.send('commerce', 'le.suppliers.setPaymentBlocked', { supplierId, paymentBlocked });
  }

  // Blocks or unblocks posting a supplier's invoices and payments in the legal entity
  setPostingBlocked(supplierId: string, postingBlocked: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.setPostingBlocked — supplierId: ${supplierId}, postingBlocked: ${postingBlocked}`);
    return this.nats.send('commerce', 'le.suppliers.setPostingBlocked', { supplierId, postingBlocked });
  }

  // Returns a supplier's legal-entity data
  async findById(supplierId: string, orgId: string): Promise<SupplierLegalEntityResponseDto> {
    this.logger.log(`le.suppliers.findById — supplierId: ${supplierId}`);
    const record = await this.nats.send<UnnamedSupplierRecord>('commerce', 'le.suppliers.findById', { supplierId });
    const [named] = await this.withPurchasingOrgs(orgId, [record]);
    return named;
  }

  // Returns the suppliers extended to the legal entity with the caller's stored table state
  async findForTable(userId: string, orgId: string): Promise<SupplierLegalEntityTableResponseDto> {
    this.logger.log('le.suppliers.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-le-supplier-records');
    const { result, count } = await this.nats.send<{ result: UnnamedSupplierRecord[]; count: number }>(
      'commerce',
      'le.suppliers.table',
      state,
    );
    return { result: await this.withPurchasingOrgs(orgId, result), count, state, activeViewId };
  }

  // The supplier's buying terms in each purchasing org serving the legal entity, named
  async findPurchasingOrgs(supplierId: string, orgId: string): Promise<SupplierPurchasingOrgResponseDto[]> {
    this.logger.log(`le.suppliers.purchasingOrgs — supplierId: ${supplierId}`);
    const records = await this.nats.send<UnnamedPurchasingOrgRecord[]>('commerce', 'le.suppliers.purchasingOrgs', {
      supplierId,
    });
    const named = await this.ownerNames.withPurchasingOrgNames(orgId, records);
    const names = await this.userService.findNamesByIds(
      orgId,
      named.flatMap((record) => record.approverUserIds),
    );
    return named.map((record) => ({
      ...record,
      approverNames: record.approverUserIds.flatMap((id) => names.get(id) ?? []),
    }));
  }

  // Names each record's purchasing orgs
  private async withPurchasingOrgs(
    orgId: string,
    rows: UnnamedSupplierRecord[],
  ): Promise<SupplierLegalEntityResponseDto[]> {
    const names = await this.ownerNames.requirePurchasingOrgNames(
      orgId,
      rows.flatMap((row) => row.purchasingOrganizationIds),
    );
    return rows.map(({ purchasingOrganizationIds, ...row }) => ({
      ...row,
      purchasingOrganizations: purchasingOrganizationIds.map((id) => ({ id, name: names.get(id) as string })),
    }));
  }

  // Removes a supplier from the legal entity
  delete(supplierId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.suppliers.delete — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'le.suppliers.delete', { supplierId });
  }
}
