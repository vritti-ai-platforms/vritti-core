import type { CreateSupplierPurchasingOrgDto } from '@commerce/supplier-purchasing-orgs/dto/request/create-supplier-purchasing-org.dto';
import type { UpdateSupplierPurchasingOrgDto } from '@commerce/supplier-purchasing-orgs/dto/request/update-supplier-purchasing-org.dto';
import type { CreatedSupplierPurchasingOrgResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/created-supplier-purchasing-org-response.dto';
import type { SupplierPurchasingOrgResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/supplier-purchasing-org-response.dto';
import type { SupplierPurchasingOrgTableResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/supplier-purchasing-org-table-response.dto';
import { UserDomainService } from '@domain/user/services/user.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

type UnnamedPurchasingOrgRecord = Omit<SupplierPurchasingOrgResponseDto, 'approverNames'>;

@Injectable()
export class PoSuppliersGatewayService {
  private readonly logger = new Logger(PoSuppliersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly userService: UserDomainService,
  ) {}

  // Extends a supplier to the session purchasing organization with its buying terms
  create(
    supplierId: string,
    dto: CreateSupplierPurchasingOrgDto,
  ): Promise<CreateResponseDto<CreatedSupplierPurchasingOrgResponseDto>> {
    this.logger.log(`po.suppliers.create — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'po.suppliers.create', { ...dto, supplierId });
  }

  // Replaces a supplier's buying terms in the purchasing organization
  update(supplierId: string, dto: UpdateSupplierPurchasingOrgDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.update — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'po.suppliers.update', { ...dto, supplierId });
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

  // Returns a supplier's buying terms in the purchasing organization with its approvers named
  async findById(supplierId: string, orgId: string): Promise<SupplierPurchasingOrgResponseDto> {
    this.logger.log(`po.suppliers.findById — supplierId: ${supplierId}`);
    const record = await this.nats.send<UnnamedPurchasingOrgRecord>('commerce', 'po.suppliers.findById', {
      supplierId,
    });
    return { ...record, approverNames: await this.approverNames(orgId, record.approverUserIds) };
  }

  // Returns the suppliers extended to the purchasing organization, with server-stored table state
  async findForTable(userId: string, orgId: string): Promise<SupplierPurchasingOrgTableResponseDto> {
    this.logger.log('po.suppliers.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-po-suppliers');
    const { result, count } = await this.nats.send<{ result: UnnamedPurchasingOrgRecord[]; count: number }>(
      'commerce',
      'po.suppliers.table',
      state,
    );
    const names = await this.userService.findNamesByIds(
      orgId,
      result.flatMap((row) => row.approverUserIds),
    );
    return {
      result: result.map((row) => ({
        ...row,
        approverNames: row.approverUserIds.flatMap((id) => names.get(id) ?? []),
      })),
      count,
      state,
      activeViewId,
    };
  }

  // Removes a supplier from the purchasing organization
  delete(supplierId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.delete — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'po.suppliers.delete', { supplierId });
  }

  // Names the given approvers in their order
  private async approverNames(orgId: string, userIds: string[]): Promise<string[]> {
    if (userIds.length === 0) return [];
    const names = await this.userService.findNamesByIds(orgId, userIds);
    return userIds.flatMap((id) => names.get(id) ?? []);
  }
}
