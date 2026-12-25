import type { OfferingPropertyDto } from '@domain/offering-properties/dto/entity/offering-property.dto';
import { AddOfferingPropertyDto } from '@domain/offering-properties/dto/request/add-offering-property.dto';
import { RemoveOfferingPropertyDto } from '@domain/offering-properties/dto/request/remove-offering-property.dto';
import { ReorderOfferingVariantOptionsDto } from '@domain/offering-properties/dto/request/reorder-offering-variant-options.dto';
import { SetOfferingPropertyValuesDto } from '@domain/offering-properties/dto/request/set-offering-property-values.dto';
import { SetOfferingPropertyVariantDto } from '@domain/offering-properties/dto/request/set-offering-property-variant.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgOfferingPropertiesService } from './services/org-offering-properties.service';

@Controller()
export class OrgOfferingPropertiesController {
  private readonly logger = new Logger(OrgOfferingPropertiesController.name);

  constructor(private readonly service: OrgOfferingPropertiesService) {}

  // Puts a property directly on one offering
  @MessagePattern({ cmd: 'org.offerings.properties.add' })
  add(@Payload() dto: AddOfferingPropertyDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`offerings.properties.add — offeringId: ${dto.offeringId}, propertyId: ${dto.propertyId}`);
    return this.service.add(dto);
  }

  // Replaces what the offering holds for one property
  @MessagePattern({ cmd: 'org.offerings.properties.setValues' })
  setValues(@Payload() dto: SetOfferingPropertyValuesDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.properties.setValues — offeringId: ${dto.offeringId}, propertyId: ${dto.propertyId}`);
    return this.service.setValues(dto);
  }

  // Marks or unmarks a property as one the offering's variants are made from
  @MessagePattern({ cmd: 'org.offerings.properties.setVariant' })
  setVariant(@Payload() dto: SetOfferingPropertyVariantDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.properties.setVariant — offeringId: ${dto.offeringId}, isVariant: ${dto.isVariant}`);
    return this.service.setVariant(dto);
  }

  // Sets the order of the offering's variant options
  @MessagePattern({ cmd: 'org.offerings.properties.reorderVariantOptions' })
  reorderVariantOptions(@Payload() dto: ReorderOfferingVariantOptionsDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.properties.reorderVariantOptions — offeringId: ${dto.offeringId}`);
    return this.service.reorderVariantOptions(dto);
  }

  // Returns every property the offering has, from its category or chosen on it, with the values it holds
  @MessagePattern({ cmd: 'org.offerings.properties.list' })
  list(@Payload() data: { offeringId: string }): Promise<OfferingPropertyDto[]> {
    this.logger.log(`offerings.properties.list — offeringId: ${data.offeringId}`);
    return this.service.list(data.offeringId);
  }

  // Takes a property chosen on the offering off it
  @MessagePattern({ cmd: 'org.offerings.properties.remove' })
  remove(@Payload() dto: RemoveOfferingPropertyDto): Promise<SuccessResponseDto> {
    this.logger.log(`offerings.properties.remove — offeringId: ${dto.offeringId}, propertyId: ${dto.propertyId}`);
    return this.service.remove(dto);
  }
}
