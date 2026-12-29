import type { ImportConsignmentCostDto } from '@domain/import-consignments/dto/entity/import-consignment-cost.dto';
import {
  AddImportCostDto,
  UpdateImportCostDto,
} from '@domain/import-consignments/dto/request/import-consignment-cost.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ImportCostsService } from './services/import-costs.service';

@Controller()
export class LeImportCostsController {
  private readonly logger = new Logger(LeImportCostsController.name);

  constructor(private readonly service: ImportCostsService) {}

  // Adds freight, insurance or customs clearance to a consignment
  @MessagePattern({ cmd: 'le.importConsignments.costs.create' })
  create(@Payload() dto: AddImportCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.costs.create — id: ${dto.consignmentId}, category: ${dto.category}`);
    return this.service.add(dto);
  }

  // Changes a cost of a consignment
  @MessagePattern({ cmd: 'le.importConsignments.costs.update' })
  update(@Payload() dto: UpdateImportCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.costs.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Returns a consignment's costs
  @MessagePattern({ cmd: 'le.importConsignments.costs.findAll' })
  findAll(@Payload() data: { consignmentId: string }): Promise<ImportConsignmentCostDto[]> {
    this.logger.log(`le.importConsignments.costs.findAll — id: ${data.consignmentId}`);
    return this.service.findForConsignment(data.consignmentId);
  }

  // Takes a cost off a consignment
  @MessagePattern({ cmd: 'le.importConsignments.costs.delete' })
  delete(@Payload() data: { consignmentId: string; id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.costs.delete — id: ${data.id}`);
    return this.service.remove(data.consignmentId, data.id);
  }
}
