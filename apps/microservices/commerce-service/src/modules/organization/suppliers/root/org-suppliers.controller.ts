import type { SupplierDetailDto, SupplierDto } from '@domain/suppliers/dto/entity/supplier.dto';
import type { SupplierCountsDto } from '@domain/suppliers/dto/entity/supplier-counts.dto';
import { BulkSetSupplierActiveDto } from '@domain/suppliers/dto/request/bulk-set-supplier-active.dto';
import { CreateInternalSupplierDto } from '@domain/suppliers/dto/request/create-internal-supplier.dto';
import { CreateSupplierDto } from '@domain/suppliers/dto/request/create-supplier.dto';
import { SetInternalSupplierCodeDto } from '@domain/suppliers/dto/request/set-internal-supplier-code.dto';
import { SetSupplierActiveDto } from '@domain/suppliers/dto/request/set-supplier-active.dto';
import { SetSupplierPostingBlockedDto } from '@domain/suppliers/dto/request/set-supplier-posting-blocked.dto';
import { SetSupplierPurchasingBlockedDto } from '@domain/suppliers/dto/request/set-supplier-purchasing-blocked.dto';
import { UpdateSupplierDto } from '@domain/suppliers/dto/request/update-supplier.dto';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgInternalSuppliersService } from './services/org-internal-suppliers.service';

@Controller()
export class OrgSuppliersController {
  private readonly logger = new Logger(OrgSuppliersController.name);

  constructor(
    private readonly service: SuppliersDomainService,
    private readonly internalSuppliersService: OrgInternalSuppliersService,
  ) {}

  // Creates a supplier of the organization referencing an existing party
  @MessagePattern({ cmd: 'org.suppliers.create' })
  create(@Payload() dto: CreateSupplierDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`org.suppliers.create — partyId: ${dto.partyId}, code: ${dto.code}`);
    return this.service.create(dto);
  }

  // Makes one of our sites an internal supplier under its legal entity's party and its code
  @MessagePattern({ cmd: 'org.suppliers.createInternal' })
  createInternal(@Payload() dto: CreateInternalSupplierDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`org.suppliers.createInternal — siteId: ${dto.siteId}, code: ${dto.siteCode}`);
    return this.internalSuppliersService.createInternal(dto);
  }

  // Updates a supplier's code and notes
  @MessagePattern({ cmd: 'org.suppliers.update' })
  update(@Payload() dto: UpdateSupplierDto): Promise<SuccessResponseDto> {
    const { id, ...data } = dto;
    this.logger.log(`org.suppliers.update — id: ${id}`);
    return this.service.update(id, data);
  }

  // Gives a site's internal supplier the site's new code
  @MessagePattern({ cmd: 'org.suppliers.setSiteCode' })
  setSiteCode(@Payload() dto: SetInternalSupplierCodeDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.setSiteCode — siteId: ${dto.siteId}, code: ${dto.code}`);
    return this.service.setSiteCode(dto.siteId, dto.code);
  }

  // Activates or deactivates a supplier
  @MessagePattern({ cmd: 'org.suppliers.setActive' })
  setActive(@Payload() dto: SetSupplierActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.setActive — id: ${dto.id}, isActive: ${dto.isActive}`);
    return this.service.setActive(dto.id, dto.isActive);
  }

  // Activates or deactivates several suppliers
  @MessagePattern({ cmd: 'org.suppliers.bulkSetActive' })
  bulkSetActive(@Payload() dto: BulkSetSupplierActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.bulkSetActive — ${dto.ids.length} selected, isActive: ${dto.isActive}`);
    return this.service.bulkSetActive(dto.ids, dto.isActive);
  }

  // Blocks or unblocks buying from a supplier in every purchasing organization
  @MessagePattern({ cmd: 'org.suppliers.setPurchasingBlocked' })
  setPurchasingBlocked(@Payload() dto: SetSupplierPurchasingBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.setPurchasingBlocked — id: ${dto.id}, blocked: ${dto.purchasingBlocked}`);
    return this.service.setPurchasingBlocked(dto.id, dto.purchasingBlocked);
  }

  // Blocks or unblocks posting a supplier's invoices and payments in every legal entity
  @MessagePattern({ cmd: 'org.suppliers.setPostingBlocked' })
  setPostingBlocked(@Payload() dto: SetSupplierPostingBlockedDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.setPostingBlocked — id: ${dto.id}, blocked: ${dto.postingBlocked}`);
    return this.service.setPostingBlocked(dto.id, dto.postingBlocked);
  }

  // Returns a supplier with its party's registrations and licenses
  @MessagePattern({ cmd: 'org.suppliers.findById' })
  findById(@Payload() data: { id: string }): Promise<SupplierDetailDto> {
    this.logger.log(`org.suppliers.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns the organization's suppliers for the table
  @MessagePattern({ cmd: 'org.suppliers.table' })
  table(@Payload() state: TableState): Promise<{ result: SupplierDto[]; count: number }> {
    this.logger.log('org.suppliers.table');
    return this.service.findForTable(state);
  }

  // Returns the legal entity of the site an internal supplier supplies from, or null for an outside supplier
  @MessagePattern({ cmd: 'org.suppliers.findSupplyingLegalEntity' })
  findSupplyingLegalEntity(@Payload() data: { id: string }): Promise<{ legalEntityId: string | null }> {
    this.logger.log(`org.suppliers.findSupplyingLegalEntity — id: ${data.id}`);
    return this.service.findSupplyingLegalEntity(data.id);
  }

  // Returns the sites that already are internal suppliers
  @MessagePattern({ cmd: 'org.suppliers.findSupplyingSiteIds' })
  findSupplyingSiteIds(): Promise<string[]> {
    this.logger.log('org.suppliers.findSupplyingSiteIds');
    return this.service.findSupplyingSiteIds();
  }

  // Refuses a new site code another supplier has while the site is an internal supplier, asked before the site changes
  @MessagePattern({ cmd: 'org.suppliers.assertSiteCodeFree' })
  assertSiteCodeFree(@Payload() dto: SetInternalSupplierCodeDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.assertSiteCodeFree — siteId: ${dto.siteId}, code: ${dto.code}`);
    return this.service.assertSiteCodeFree(dto.siteId, dto.code);
  }

  // Counts a supplier's items, party people, purchasing orgs and legal entities, one per tab of its detail page
  @MessagePattern({ cmd: 'org.suppliers.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<SupplierCountsDto> {
    this.logger.log(`org.suppliers.findCounts — id: ${data.id}`);
    return this.service.findCounts(data.id);
  }

  // Deletes a supplier nothing references
  @MessagePattern({ cmd: 'org.suppliers.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
