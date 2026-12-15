import type { CreateSupplierLeEnrollmentDto } from '@commerce/supplier-le-enrollments/dto/request/create-supplier-le-enrollment.dto';
import type { UpdateSupplierLeEnrollmentDto } from '@commerce/supplier-le-enrollments/dto/request/update-supplier-le-enrollment.dto';
import type { CreatedSupplierLeEnrollmentResponseDto } from '@commerce/supplier-le-enrollments/dto/response/created-supplier-le-enrollment-response.dto';
import type { SupplierLeEnrollmentResponseDto } from '@commerce/supplier-le-enrollments/dto/response/supplier-le-enrollment-response.dto';
import type { SupplierLeEnrollmentTableResponseDto } from '@commerce/supplier-le-enrollments/dto/response/supplier-le-enrollment-table-response.dto';
import type { SupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-response.dto';
import { UserDomainService } from '@domain/user/services/user.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

type UnnamedSupplierRecord = Omit<SupplierLeEnrollmentResponseDto, 'purchasingOrganizations' | 'supplyingSite'> & {
  purchasingOrganizationIds: string[];
};

type UnnamedPurchasingOrgRecord = Omit<
  SupplierPoEnrollmentResponseDto,
  'approverNames' | 'purchasingOrganizationName' | 'supplyingSite'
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

  // Enrolls a supplier of the organization to the legal entity
  create(dto: CreateSupplierLeEnrollmentDto): Promise<CreateResponseDto<CreatedSupplierLeEnrollmentResponseDto>> {
    this.logger.log(`le.suppliers.create — supplierId: ${dto.supplierId}`);
    return this.nats.send('commerce', 'le.suppliers.create', dto);
  }

  // Updates a supplier's legal-entity data
  update(supplierId: string, dto: UpdateSupplierLeEnrollmentDto): Promise<SuccessResponseDto> {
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
  async findById(supplierId: string, orgId: string): Promise<SupplierLeEnrollmentResponseDto> {
    this.logger.log(`le.suppliers.findById — supplierId: ${supplierId}`);
    const record = await this.nats.send<UnnamedSupplierRecord>('commerce', 'le.suppliers.findById', { supplierId });
    const [named] = await this.withPurchasingOrgs(orgId, [record]);
    return named;
  }

  // Returns the suppliers enrolled in the legal entity with the caller's stored table state
  async findForTable(userId: string, orgId: string): Promise<SupplierLeEnrollmentTableResponseDto> {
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
  async findPurchasingOrgs(supplierId: string, orgId: string): Promise<SupplierPoEnrollmentResponseDto[]> {
    this.logger.log(`le.suppliers.poEnrollments — supplierId: ${supplierId}`);
    const records = await this.nats.send<UnnamedPurchasingOrgRecord[]>('commerce', 'le.suppliers.poEnrollments', {
      supplierId,
    });
    const named = await this.ownerNames.withSupplyingSites(
      orgId,
      await this.ownerNames.withPurchasingOrgNames(orgId, records),
    );
    const names = await this.userService.findNamesByIds(
      orgId,
      named.flatMap((record) => record.approverUserIds),
    );
    return named.map((record) => ({
      ...record,
      approverNames: record.approverUserIds.flatMap((id) => names.get(id) ?? []),
    }));
  }

  // Names each record's purchasing orgs and, for an internal supplier, its site
  private async withPurchasingOrgs(
    orgId: string,
    rows: UnnamedSupplierRecord[],
  ): Promise<SupplierLeEnrollmentResponseDto[]> {
    const [names, withSites] = await Promise.all([
      this.ownerNames.requirePurchasingOrgNames(
        orgId,
        rows.flatMap((row) => row.purchasingOrganizationIds),
      ),
      this.ownerNames.withSupplyingSites(orgId, rows),
    ]);
    return withSites.map(({ purchasingOrganizationIds, ...row }) => ({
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
