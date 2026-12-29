import type { CustomsDeclarationDto } from '@domain/import-consignments/dto/entity/customs-declaration.dto';
import {
  CustomsDeclarationFieldsDto,
  CustomsDeclarationRefDto,
  RecordDutyPaymentDto,
  SetAssessedChargeDto,
  SetDeclaredValueDto,
  UpdateCustomsDeclarationDto,
} from '@domain/import-consignments/dto/request/customs-declaration.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { CustomsDeclarationsService } from './services/customs-declarations.service';

@Controller()
export class LeCustomsDeclarationsController {
  private readonly logger = new Logger(LeCustomsDeclarationsController.name);

  constructor(private readonly service: CustomsDeclarationsService) {}

  // Drafts a consignment's customs declaration, or an amendment of the one customs assessed it by
  @MessagePattern({ cmd: 'le.importConsignments.declarations.create' })
  create(
    @Payload() dto: CustomsDeclarationFieldsDto,
  ): Promise<CreateResponseDto<{ id: string; declarationNumber: string }>> {
    this.logger.log(`le.importConsignments.declarations.create — consignment: ${dto.consignmentId}`);
    return this.service.create(dto);
  }

  // Changes a draft's number, date, rates and who pays
  @MessagePattern({ cmd: 'le.importConsignments.declarations.update' })
  update(@Payload() dto: UpdateCustomsDeclarationDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Sets the customs value of a draft's line
  @MessagePattern({ cmd: 'le.importConsignments.declarations.setValue' })
  setValue(@Payload() dto: SetDeclaredValueDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.setValue — line: ${dto.lineId}`);
    return this.service.setValue(dto);
  }

  // Sets what customs assessed for one charge on a draft's line
  @MessagePattern({ cmd: 'le.importConsignments.declarations.setAssessed' })
  setAssessed(@Payload() dto: SetAssessedChargeDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.setAssessed — charge: ${dto.chargeId}`);
    return this.service.setAssessed(dto);
  }

  // Posts a draft as what customs assessed
  @MessagePattern({ cmd: 'le.importConsignments.declarations.post' })
  post(@Payload() ref: CustomsDeclarationRefDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.post — id: ${ref.id}`);
    return this.service.post(ref, headers.userId);
  }

  // Records when we paid customs ourselves
  @MessagePattern({ cmd: 'le.importConsignments.declarations.recordPayment' })
  recordPayment(@Payload() dto: RecordDutyPaymentDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.recordPayment — id: ${dto.id}`);
    return this.service.recordPayment(dto);
  }

  // Returns a consignment's declarations with every line and charge
  @MessagePattern({ cmd: 'le.importConsignments.declarations.findAll' })
  findAll(@Payload() data: { consignmentId: string }): Promise<CustomsDeclarationDto[]> {
    this.logger.log(`le.importConsignments.declarations.findAll — consignment: ${data.consignmentId}`);
    return this.service.findForConsignment(data.consignmentId);
  }

  // Deletes a draft
  @MessagePattern({ cmd: 'le.importConsignments.declarations.delete' })
  delete(@Payload() ref: CustomsDeclarationRefDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.importConsignments.declarations.delete — id: ${ref.id}`);
    return this.service.delete(ref);
  }
}
