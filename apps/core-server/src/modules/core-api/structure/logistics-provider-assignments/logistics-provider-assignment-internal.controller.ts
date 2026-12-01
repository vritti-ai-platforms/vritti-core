import type { LogisticsProviderAssignmentDto } from '@domain/logistics-provider-assignment/dto/entity/logistics-provider-assignment.dto';
import { CreateLogisticsProviderAssignmentDto } from '@domain/logistics-provider-assignment/dto/request/create-logistics-provider-assignment.dto';
import { UpdateLogisticsProviderAssignmentDto } from '@domain/logistics-provider-assignment/dto/request/update-logistics-provider-assignment.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgId } from '@/security/decorators';
import {
  ApiCreateLogisticsProviderAssignmentInternal,
  ApiDeleteLogisticsProviderAssignmentInternal,
  ApiListLogisticsProviderAssignmentsInternal,
  ApiUpdateLogisticsProviderAssignmentInternal,
} from './docs/logistics-provider-assignment-internal.docs';
import { LogisticsProviderAssignmentService } from './services/logistics-provider-assignment-api.service';

@ApiTags('Structure - Logistics Provider Assignments (internal)')
@Require(AuthType.Cloud)
@Controller('logistics-provider-assignments/internal')
export class LogisticsProviderAssignmentInternalController {
  private readonly logger = new Logger(LogisticsProviderAssignmentInternalController.name);

  constructor(private readonly assignmentService: LogisticsProviderAssignmentService) {}

  // Lists every level's own logistics provider settings in the organization
  @Get()
  @ApiListLogisticsProviderAssignmentsInternal()
  list(): Promise<LogisticsProviderAssignmentDto[]> {
    this.logger.log('GET /logistics-provider-assignments/internal');
    return this.assignmentService.list();
  }

  // Gives the organization, a legal entity or a site its own setting for a provider
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateLogisticsProviderAssignmentInternal()
  create(
    @OrgId() orgId: string,
    @Body() dto: CreateLogisticsProviderAssignmentDto,
  ): Promise<CreateResponseDto<LogisticsProviderAssignmentDto>> {
    this.logger.log(`POST /logistics-provider-assignments/internal — ${dto.providerCode}`);
    return this.assignmentService.create(orgId, dto);
  }

  // Picks another account or switches the provider on or off at the level
  @Patch(':id')
  @ApiUpdateLogisticsProviderAssignmentInternal()
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLogisticsProviderAssignmentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /logistics-provider-assignments/internal/${id}`);
    return this.assignmentService.update(id, dto);
  }

  // Removes the level's setting, so it follows the next wider level again
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiDeleteLogisticsProviderAssignmentInternal()
  delete(@Param('id', ParseUUIDPipe) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /logistics-provider-assignments/internal/${id}`);
    return this.assignmentService.delete(id);
  }
}
