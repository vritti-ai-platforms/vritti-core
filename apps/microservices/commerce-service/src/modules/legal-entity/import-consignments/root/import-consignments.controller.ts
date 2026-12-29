import type {
  ImportConsignmentCountsDto,
  ImportConsignmentDto,
} from '@domain/import-consignments/dto/entity/import-consignment.dto';
import type { ImportConsignmentLineDto } from '@domain/import-consignments/dto/entity/import-consignment-line.dto';
import type { ImportWorkingsDto } from '@domain/import-consignments/dto/entity/import-workings.dto';
import {
  AddImportDeliveriesDto,
  CreateImportConsignmentDto,
  RemoveImportDeliveryDto,
  SetImportConsignmentStatusDto,
  UpdateImportConsignmentDto,
  UpdateImportLineDto,
} from '@domain/import-consignments/dto/request/import-consignment.dto';
import { ImportConsignmentsDomainService } from '@domain/import-consignments/services/import-consignments.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { RpcLeCurrencyCode } from '@vritti/platform/tenancy/nats';
import { ImportConsignmentsService } from './services/import-consignments.service';

@Controller()
export class LeImportConsignmentsController {
  private readonly logger = new Logger(LeImportConsignmentsController.name);

  constructor(
    private readonly service: ImportConsignmentsService,
    private readonly consignmentsService: ImportConsignmentsDomainService,
  ) {}

  // Creates a planned consignment of deliveries coming to one of the legal entity's sites from abroad
  @MessagePattern({ cmd: 'le.importConsignments.create' })
  create(
    @Payload() dto: CreateImportConsignmentDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<CreateResponseDto<{ id: string; consignmentNumber: string }>> {
    this.logger.log(`le.importConsignments.create — site: ${dto.siteId}`);
    return this.service.create(dto, leCurrencyCode);
  }

  // Changes a consignment's delivery terms, transport document, arrival or notes
  @MessagePattern({ cmd: 'le.importConsignments.update' })
  update(@Payload() dto: UpdateImportConsignmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Moves a consignment customs has not cleared along its way
  @MessagePattern({ cmd: 'le.importConsignments.setStatus' })
  setStatus(@Payload() dto: SetImportConsignmentStatusDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.setStatus — id: ${dto.id}, status: ${dto.status}`);
    return this.service.setStatus(dto);
  }

  // Puts more deliveries on a consignment
  @MessagePattern({ cmd: 'le.importConsignments.addDeliveries' })
  addDeliveries(@Payload() dto: AddImportDeliveriesDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.addDeliveries — id: ${dto.consignmentId}`);
    return this.service.addDeliveries(dto);
  }

  // Takes a delivery off a consignment
  @MessagePattern({ cmd: 'le.importConsignments.removeDelivery' })
  removeDelivery(@Payload() dto: RemoveImportDeliveryDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `le.importConsignments.removeDelivery — id: ${dto.consignmentId}, delivery: ${dto.inboundDeliveryId}`,
    );
    return this.service.removeDelivery(dto);
  }

  // Corrects a line's commodity code or country of origin
  @MessagePattern({ cmd: 'le.importConsignments.updateLine' })
  updateLine(@Payload() dto: UpdateImportLineDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.updateLine — id: ${dto.id}`);
    return this.service.updateLine(dto);
  }

  // Returns one consignment
  @MessagePattern({ cmd: 'le.importConsignments.findById' })
  findById(@Payload() data: { id: string }): Promise<ImportConsignmentDto> {
    this.logger.log(`le.importConsignments.findById — id: ${data.id}`);
    return this.consignmentsService.findById(data.id);
  }

  // Returns one page of the consignments of the legal entity's sites
  @MessagePattern({ cmd: 'le.importConsignments.table' })
  table(@Payload() state: TableState): Promise<{ result: ImportConsignmentDto[]; count: number }> {
    this.logger.log('le.importConsignments.table');
    return this.consignmentsService.findForTable(state);
  }

  // Counts the rows of each of a consignment's tabs
  @MessagePattern({ cmd: 'le.importConsignments.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<ImportConsignmentCountsDto> {
    this.logger.log(`le.importConsignments.findCounts — id: ${data.id}`);
    return this.consignmentsService.findCounts(data.id);
  }

  // Returns a consignment's goods
  @MessagePattern({ cmd: 'le.importConsignments.findLines' })
  findLines(@Payload() data: { id: string }): Promise<ImportConsignmentLineDto[]> {
    this.logger.log(`le.importConsignments.findLines — id: ${data.id}`);
    return this.consignmentsService.findLines(data.id);
  }

  // Shows how a consignment's duty and costs work out
  @MessagePattern({ cmd: 'le.importConsignments.findWorkings' })
  findWorkings(@Payload() data: { id: string }): Promise<ImportWorkingsDto> {
    this.logger.log(`le.importConsignments.findWorkings — id: ${data.id}`);
    return this.service.findWorkings(data.id);
  }

  // Deletes a consignment nothing of which was received, assessed or invoiced
  @MessagePattern({ cmd: 'le.importConsignments.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
