import type { LogisticsProviderAssignmentDto } from '@domain/provider-assignments/dto/entity/logistics-provider-assignment.dto';
import { CreateLogisticsProviderAssignmentDto } from '@domain/provider-assignments/dto/request/create-logistics-provider-assignment.dto';
import { ProviderAssignmentIdDto } from '@domain/provider-assignments/dto/request/provider-assignment-id.dto';
import { UpdateLogisticsProviderAssignmentDto } from '@domain/provider-assignments/dto/request/update-logistics-provider-assignment.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { AssignmentsRootService } from './services/assignments-root.service';

@Controller()
export class AssignmentsRootController {
  private readonly logger = new Logger(AssignmentsRootController.name);

  constructor(private readonly service: AssignmentsRootService) {}

  // Gives the organization, a legal entity or a site its own setting for a provider
  @MessagePattern({ cmd: 'logistics.assignments.create' })
  create(
    @Payload() dto: CreateLogisticsProviderAssignmentDto,
  ): Promise<CreateResponseDto<LogisticsProviderAssignmentDto>> {
    this.logger.log(`assignments.create — provider: ${dto.providerCode}`);
    return this.service.create(dto);
  }

  // Picks another account or switches the provider on or off at the level
  @MessagePattern({ cmd: 'logistics.assignments.update' })
  update(@Payload() dto: UpdateLogisticsProviderAssignmentDto): Promise<SuccessResponseDto> {
    const { id, ...data } = dto;
    this.logger.log(`assignments.update — id: ${id}`);
    return this.service.update(id, data);
  }

  // Lists every level's own logistics provider settings in the organization
  @MessagePattern({ cmd: 'logistics.assignments.list' })
  list(): Promise<LogisticsProviderAssignmentDto[]> {
    this.logger.log('assignments.list');
    return this.service.list();
  }

  // Removes the level's setting, so it follows the next wider level again
  @MessagePattern({ cmd: 'logistics.assignments.delete' })
  delete(@Payload() dto: ProviderAssignmentIdDto): Promise<SuccessResponseDto> {
    this.logger.log(`assignments.delete — id: ${dto.id}`);
    return this.service.delete(dto.id);
  }
}
