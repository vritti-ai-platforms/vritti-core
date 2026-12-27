import type { SupplierDeliveryCostDto } from '@domain/supplier-delivery-costs/dto/entity/supplier-delivery-cost.dto';
import type { AddSupplierDeliveryCostDto } from '@domain/supplier-delivery-costs/dto/request/add-supplier-delivery-cost.dto';
import type { UpdateSupplierDeliveryCostDto } from '@domain/supplier-delivery-costs/dto/request/update-supplier-delivery-cost.dto';
import { SupplierDeliveryCostsDomainService } from '@domain/supplier-delivery-costs/services/supplier-delivery-costs.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { formatISO } from 'date-fns';

@Injectable()
export class PoSupplierDeliveryCostsService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly deliveryCostsService: SupplierDeliveryCostsDomainService,
  ) {}

  // Adds a delivery cost the purchasing organization agreed with a supplier, ending the same one already running
  create(dto: AddSupplierDeliveryCostDto, purchasingOrgId: string): Promise<CreateResponseDto<{ id: string }>> {
    return this.database.runInTransaction(() => this.deliveryCostsService.create(dto, purchasingOrgId));
  }

  // Changes how a delivery cost is charged, its breaks, who is paid and when it ends
  update(dto: UpdateSupplierDeliveryCostDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(() => this.deliveryCostsService.update(dto));
  }

  // One page of the delivery costs the purchasing organization agreed with a supplier
  findForTable(
    supplierId: string,
    purchasingOrgId: string,
    state: TableState,
  ): Promise<{ result: SupplierDeliveryCostDto[]; count: number }> {
    return this.deliveryCostsService.findForTable(
      supplierId,
      purchasingOrgId,
      state,
      formatISO(new Date(), { representation: 'date' }),
    );
  }

  // Deletes a delivery cost; orders that copied it keep their copy
  delete(id: string): Promise<SuccessResponseDto> {
    return this.deliveryCostsService.delete(id);
  }
}
