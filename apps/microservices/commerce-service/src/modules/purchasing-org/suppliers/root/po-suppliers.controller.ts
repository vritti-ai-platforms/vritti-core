import type { SupplierPurchasingOrgDto } from '@domain/supplier-purchasing-orgs/dto/entity/supplier-purchasing-org.dto';
import { CreateSupplierPurchasingOrgDto } from '@domain/supplier-purchasing-orgs/dto/request/create-supplier-purchasing-org.dto';
import { SetSupplierPurchasingOrgActiveDto } from '@domain/supplier-purchasing-orgs/dto/request/set-supplier-purchasing-org-active.dto';
import { SetSupplierPurchasingOrgBlockedDto } from '@domain/supplier-purchasing-orgs/dto/request/set-supplier-purchasing-org-blocked.dto';
import { UpdateSupplierPurchasingOrgDto } from '@domain/supplier-purchasing-orgs/dto/request/update-supplier-purchasing-org.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PoSuppliersService } from './services/po-suppliers.service';

@Controller()
export class PoSuppliersController {
  private readonly logger = new Logger(PoSuppliersController.name);

  constructor(private readonly service: PoSuppliersService) {}

  // Extends a supplier to the caller's purchasing org with its buying terms
  @MessagePattern({ cmd: 'po.suppliers.create' })
  create(@Payload() dto: CreateSupplierPurchasingOrgDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`po.suppliers.create — supplierId: ${dto.supplierId}`);
    return this.service.create(dto);
  }

  // Replaces a supplier's buying terms in the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.update' })
  update(@Payload() dto: UpdateSupplierPurchasingOrgDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.update — supplierId: ${dto.supplierId}`);
    return this.service.update(dto);
  }

  // Blocks or unblocks buying from a supplier in the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.setPurchasingBlocked' })
  setPurchasingBlocked(@Payload() dto: SetSupplierPurchasingOrgBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.setPurchasingBlocked — supplierId: ${dto.supplierId}, ${dto.purchasingBlocked}`);
    return this.service.setPurchasingBlocked(dto.supplierId, dto.purchasingBlocked);
  }

  // Activates or deactivates a supplier in the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.setActive' })
  setActive(@Payload() dto: SetSupplierPurchasingOrgActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.setActive — supplierId: ${dto.supplierId}, isActive: ${dto.isActive}`);
    return this.service.setActive(dto.supplierId, dto.isActive);
  }

  // Returns a supplier's buying terms in the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.findById' })
  findById(@Payload() data: { supplierId: string }): Promise<SupplierPurchasingOrgDto> {
    this.logger.log(`po.suppliers.findById — supplierId: ${data.supplierId}`);
    return this.service.findById(data.supplierId);
  }

  // Returns the suppliers extended to the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.table' })
  table(@Payload() state: TableState): Promise<{ result: SupplierPurchasingOrgDto[]; count: number }> {
    this.logger.log('po.suppliers.table');
    return this.service.findForTable(state);
  }

  // Removes a supplier from the caller's purchasing org
  @MessagePattern({ cmd: 'po.suppliers.delete' })
  delete(@Payload() data: { supplierId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.delete — supplierId: ${data.supplierId}`);
    return this.service.delete(data.supplierId);
  }
}
