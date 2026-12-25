import type { OfferingPropertyDto } from '@domain/offering-properties/dto/entity/offering-property.dto';
import type { AddOfferingPropertyDto } from '@domain/offering-properties/dto/request/add-offering-property.dto';
import type { RemoveOfferingPropertyDto } from '@domain/offering-properties/dto/request/remove-offering-property.dto';
import type { ReorderOfferingVariantOptionsDto } from '@domain/offering-properties/dto/request/reorder-offering-variant-options.dto';
import type { SetOfferingPropertyValuesDto } from '@domain/offering-properties/dto/request/set-offering-property-values.dto';
import type { SetOfferingPropertyVariantDto } from '@domain/offering-properties/dto/request/set-offering-property-variant.dto';
import { OfferingPropertiesDomainService } from '@domain/offering-properties/services/offering-properties.service';
import type { BulkSetVariantsPropertyValuesDto } from '@domain/offering-variants/dto/request/bulk-set-variants-property-values.dto';
import type { SetVariantPropertyValuesDto } from '@domain/offering-variants/dto/request/set-variant-property-values.dto';
import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PropertyValueResolverService } from './property-value-resolver.service';

@Injectable()
export class OrgOfferingPropertiesService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly offeringProperties: OfferingPropertiesDomainService,
    private readonly variants: OfferingVariantsDomainService,
    private readonly resolver: PropertyValueResolverService,
  ) {}

  // Puts a property directly on one offering
  add(dto: AddOfferingPropertyDto): Promise<CreateResponseDto<{ id: string }>> {
    return this.offeringProperties.add(dto);
  }

  // Replaces what the offering holds for one property and rebuilds its variants' cached facets
  setValues(dto: SetOfferingPropertyValuesDto): Promise<SuccessResponseDto> {
    const { offeringId, propertyId, ...entries } = dto;
    return this.database.runInTransaction(async () => {
      const values = await this.resolver.resolve(propertyId, entries);
      const result = await this.offeringProperties.setValues(offeringId, propertyId, values);
      await this.variants.refreshFacetsOfOffering(offeringId);
      return result;
    });
  }

  // Marks or unmarks a property as a variant option and rebuilds the variants' cached facets
  setVariant(dto: SetOfferingPropertyVariantDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const result = await this.offeringProperties.setVariant(dto);
      await this.variants.refreshFacetsOfOffering(dto.offeringId);
      return result;
    });
  }

  // Replaces what one variant holds of its own for a property its offering has
  async setVariantValues(dto: SetVariantPropertyValuesDto): Promise<SuccessResponseDto> {
    const { id, propertyId, ...entries } = dto;
    const variant = await this.variants.findById(id);
    const property = await this.offeringProperties.requireDetailProperty(variant.offeringId, propertyId);
    return this.database.runInTransaction(async () => {
      const values = await this.resolver.resolve(propertyId, entries);
      return this.variants.setPropertyValues(id, property, values);
    });
  }

  // Replaces what many variants of one offering hold of their own for a property the offering has
  async bulkSetVariantValues(dto: BulkSetVariantsPropertyValuesDto): Promise<SuccessResponseDto> {
    const { offeringId, ids, propertyId, ...entries } = dto;
    const property = await this.offeringProperties.requireDetailProperty(offeringId, propertyId);
    return this.database.runInTransaction(async () => {
      const values = await this.resolver.resolve(propertyId, entries);
      return this.variants.bulkSetPropertyValues({ offeringId, ids }, property, values);
    });
  }

  // Sets the order of the offering's variant options and rebuilds the variants' cached facets
  reorderVariantOptions(dto: ReorderOfferingVariantOptionsDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const result = await this.offeringProperties.reorderVariantOptions(dto);
      await this.variants.refreshFacetsOfOffering(dto.offeringId);
      return result;
    });
  }

  // Returns every property the offering has with the values it holds
  list(offeringId: string): Promise<OfferingPropertyDto[]> {
    return this.offeringProperties.list(offeringId);
  }

  // Takes a property chosen on the offering off it and rebuilds its variants' cached facets
  remove(dto: RemoveOfferingPropertyDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const result = await this.offeringProperties.remove(dto.offeringId, dto.propertyId);
      await this.variants.refreshFacetsOfOffering(dto.offeringId);
      return result;
    });
  }
}
