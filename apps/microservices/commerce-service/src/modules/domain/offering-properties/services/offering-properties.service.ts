import type { ResolvedPropertyValues } from '@domain/properties/dto/entity/resolved-property-values.dto';
import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PropertyTypeValues } from '@/db/schema';
import {
  type AppliedPropertyRow,
  type LinkedPropertyRow,
  OfferingPropertyDto,
  type OfferingPropertyValueRow,
} from '../dto/entity/offering-property.dto';
import type { AddOfferingPropertyDto } from '../dto/request/add-offering-property.dto';
import type { ReorderOfferingVariantOptionsDto } from '../dto/request/reorder-offering-variant-options.dto';
import type { SetOfferingPropertyVariantDto } from '../dto/request/set-offering-property-variant.dto';
import {
  OfferingPropertiesDomainRepository,
  type OfferingPropertiesOffering,
} from '../repositories/offering-properties.repository';

interface AppliedProperty {
  property: AppliedPropertyRow;
  categoryName: string | null;
  link: LinkedPropertyRow | null;
}

@Injectable()
export class OfferingPropertiesDomainService {
  private readonly logger = new Logger(OfferingPropertiesDomainService.name);

  constructor(private readonly repository: OfferingPropertiesDomainRepository) {}

  // Puts a property directly on one offering that does not get it from its category
  async add(data: AddOfferingPropertyDto): Promise<CreateResponseDto<{ id: string }>> {
    const offering = await this.requireOffering(data.offeringId);
    const property = await this.repository.findProperty(data.propertyId);
    if (!property) throw new NotFoundException('Property not found.');
    if (!property.isPropertyActive) {
      throw new BadRequestException({
        label: 'Property Inactive',
        detail: `"${property.name}" is inactive. Activate it or pick another property.`,
        errors: [{ field: 'propertyId', message: 'Property inactive' }],
      });
    }
    const already = (await this.findApplied(offering)).find((entry) => entry.property.propertyId === data.propertyId);
    if (already) {
      throw new ConflictException({
        label: 'Already On Offering',
        detail: already.categoryName
          ? `"${offering.name}" already gets "${property.name}" from the category "${already.categoryName}".`
          : `"${property.name}" is already on "${offering.name}".`,
        errors: [{ field: 'propertyId', message: 'Already on this offering' }],
      });
    }

    const created = await this.repository.create({
      offeringId: data.offeringId,
      propertyId: data.propertyId,
      sortOrder: await this.repository.nextSortOrder(data.offeringId),
    });
    this.logger.log(`Added property ${property.code} to offering ${offering.code}`);
    return { success: true, message: `"${property.name}" added.`, data: { id: created.id } };
  }

  // Replaces what the offering holds for one property, keeping every value its variants are made from
  async setValues(offeringId: string, propertyId: string, values: ResolvedPropertyValues): Promise<SuccessResponseDto> {
    const offering = await this.requireOffering(offeringId);
    const applied = await this.requireApplied(offering, propertyId);
    const { property } = applied;
    const isVariant = applied.link?.isVariant === true;
    await this.assertValuesFit(property, isVariant, values);

    const held = (await this.repository.findValues(offeringId)).filter((row) => row.propertyId === propertyId);
    const wanted = new Set(values.valueIds);
    const dropped = held.filter((row) => row.valueId === null || !wanted.has(row.valueId));
    this.assertNotHeldByVariants(property, dropped);
    const heldValueIds = new Set(held.flatMap((row) => (row.valueId === null ? [] : [row.valueId])));

    await this.repository.transaction(async () => {
      await this.repository.deleteValues(dropped.map((row) => row.id));
      await this.repository.insertValues([
        ...values.valueIds
          .filter((valueId) => !heldValueIds.has(valueId))
          .map((valueId) => ({ offeringId, propertyId, valueId })),
        ...(values.text === null ? [] : [{ offeringId, propertyId, textValue: values.text }]),
      ]);
    });

    this.logger.log(`Set ${property.code} on offering ${offering.code}`);
    const count = values.valueIds.length + (values.text === null ? 0 : 1);
    return {
      success: true,
      message: count === 0 ? `"${property.name}" cleared.` : `"${property.name}" saved.`,
    };
  }

  // Marks a property as one the offering's variants are made from, or takes the mark off
  async setVariant(data: SetOfferingPropertyVariantDto): Promise<SuccessResponseDto> {
    const offering = await this.requireOffering(data.offeringId);
    const applied = await this.requireApplied(offering, data.propertyId);
    const { property, link } = applied;
    const isVariant = link?.isVariant === true;
    if (isVariant === data.isVariant) {
      return { success: true, message: `"${property.name}" is unchanged.` };
    }

    if (data.isVariant) {
      this.assertCanMakeVariants(property);
      if (link) {
        await this.repository.update(link.linkId, { isVariant: true });
      } else {
        await this.repository.create({
          offeringId: data.offeringId,
          propertyId: data.propertyId,
          isVariant: true,
          sortOrder: await this.repository.nextSortOrder(data.offeringId),
        });
      }
      this.logger.log(`Marked ${property.code} as a variant option of offering ${offering.code}`);
      return { success: true, message: `"${property.name}" now makes variants. Pick the values it comes in.` };
    }

    const holding = await this.repository.countVariantsHolding(data.offeringId, data.propertyId);
    if (holding > 0) {
      throw new ConflictException({
        label: 'Variants Use It',
        detail: `${pluralize('variant', holding, true)} of "${offering.name}" ${holding === 1 ? 'is' : 'are'} made from "${property.name}". Remove those variants first.`,
      });
    }
    if (link && applied.categoryName !== null) await this.repository.delete(link.linkId);
    if (link && applied.categoryName === null) await this.repository.update(link.linkId, { isVariant: false });
    this.logger.log(`Unmarked ${property.code} as a variant option of offering ${offering.code}`);
    return { success: true, message: `"${property.name}" no longer makes variants.` };
  }

  // Sets the order of the offering's variant options, which is the order of the segments in a new variant's code
  async reorderVariantOptions(data: ReorderOfferingVariantOptionsDto): Promise<SuccessResponseDto> {
    const offering = await this.requireOffering(data.offeringId);
    const options = (await this.repository.findLinked(data.offeringId)).filter((link) => link.isVariant);
    const current = new Set(options.map((link) => link.propertyId));
    const incoming = new Set(data.propertyIds);
    if (
      incoming.size !== data.propertyIds.length ||
      incoming.size !== current.size ||
      data.propertyIds.some((id) => !current.has(id))
    ) {
      throw new BadRequestException({
        label: 'Incomplete Order',
        detail: "The list must contain every one of this offering's variant options exactly once.",
        errors: [{ field: 'propertyIds', message: 'Does not match the offering' }],
      });
    }

    const linkIdOf = new Map(options.map((link) => [link.propertyId, link.linkId]));
    await this.repository.transaction(async () => {
      for (const [index, propertyId] of data.propertyIds.entries()) {
        await this.repository.update(linkIdOf.get(propertyId) as string, { sortOrder: index });
      }
    });
    this.logger.log(`Reordered ${data.propertyIds.length} variant options on offering ${offering.code}`);
    return { success: true, message: 'Variant option order updated.' };
  }

  // Returns every property the offering has, from its category or chosen on it, with the values it holds
  async list(offeringId: string): Promise<OfferingPropertyDto[]> {
    const offering = await this.requireOffering(offeringId);
    const [applied, values] = await Promise.all([this.findApplied(offering), this.repository.findValues(offeringId)]);
    const valuesByProperty = _.groupBy(values, (row) => row.propertyId);
    return applied.map((entry) =>
      OfferingPropertyDto.from(
        entry.property,
        { categoryName: entry.categoryName, isVariant: entry.link?.isVariant === true },
        valuesByProperty[entry.property.propertyId] ?? [],
      ),
    );
  }

  // Returns a property the offering has and its variants are not made from, the kind a variant may hold its own value of
  async requireDetailProperty(offeringId: string, propertyId: string): Promise<{ id: string; name: string }> {
    const offering = await this.requireOffering(offeringId);
    const { property, link } = await this.requireApplied(offering, propertyId);
    if (link?.isVariant) {
      throw new BadRequestException({
        label: 'Variant Option',
        detail: `The variants of "${offering.name}" are made from "${property.name}", so each already has its value.`,
        errors: [{ field: 'propertyId', message: 'This property makes the variants' }],
      });
    }
    return { id: property.propertyId, name: property.name };
  }

  // Takes a property chosen on the offering off it; the values it holds stay stored and stop being shown
  async remove(offeringId: string, propertyId: string): Promise<SuccessResponseDto> {
    const offering = await this.requireOffering(offeringId);
    const applied = await this.requireApplied(offering, propertyId);
    if (applied.categoryName !== null || applied.link === null) {
      throw new ConflictException({
        label: 'From The Category',
        detail: `"${offering.name}" gets "${applied.property.name}" from the category "${applied.categoryName}", so it is removed there.`,
      });
    }
    const holding = await this.repository.countVariantsHolding(offeringId, propertyId);
    if (holding > 0) {
      throw new ConflictException({
        label: 'Variants Use It',
        detail: `${pluralize('variant', holding, true)} of "${offering.name}" ${holding === 1 ? 'holds' : 'hold'} a value of "${applied.property.name}". Clear it from those variants first.`,
      });
    }
    await this.repository.delete(applied.link.linkId);
    this.logger.log(`Removed property ${applied.property.code} from offering ${offering.code}`);
    return { success: true, message: `"${applied.property.name}" removed.` };
  }

  // Returns the offering's properties: its category's first, then those chosen on it, variant marks merged in
  private async findApplied(offering: OfferingPropertiesOffering): Promise<AppliedProperty[]> {
    const [fromCategory, linked] = await Promise.all([
      offering.categoryId ? this.repository.findCategoryApplied(offering.categoryId) : Promise.resolve([]),
      this.repository.findLinked(offering.id),
    ]);
    const linkOf = new Map(linked.map((link) => [link.propertyId, link]));
    const categoryIds = new Set(fromCategory.map((row) => row.propertyId));
    return [
      ..._.uniqBy(fromCategory, (row) => row.propertyId).map(({ categoryName, ...property }) => ({
        property,
        categoryName,
        link: linkOf.get(property.propertyId) ?? null,
      })),
      ...linked
        .filter((link) => !categoryIds.has(link.propertyId))
        .map((link) => ({ property: link, categoryName: null, link })),
    ];
  }

  // Loads one property of the offering, refusing a property the offering does not have
  private async requireApplied(offering: OfferingPropertiesOffering, propertyId: string): Promise<AppliedProperty> {
    const applied = (await this.findApplied(offering)).find((entry) => entry.property.propertyId === propertyId);
    if (applied) return applied;
    throw new NotFoundException({
      label: 'Not On Offering',
      detail: `"${offering.name}" does not have that property. Add it to the offering or its category first.`,
    });
  }

  // Refuses a text or several-values property as a variant option: a variant holds exactly one listed value of it
  private assertCanMakeVariants(property: AppliedPropertyRow): void {
    if (property.type !== PropertyTypeValues.TEXT && !property.isMultiValued) return;
    throw new BadRequestException({
      label: 'Cannot Make Variants',
      detail:
        property.type === PropertyTypeValues.TEXT
          ? `"${property.name}" is free text. Use a value list to make variants.`
          : `"${property.name}" holds several values at once, and a variant has exactly one.`,
      errors: [{ field: 'isVariant', message: 'This property cannot make variants' }],
    });
  }

  // Refuses values of the wrong kind, of another property, or more of them than the property holds
  private async assertValuesFit(
    property: AppliedPropertyRow,
    isVariant: boolean,
    values: ResolvedPropertyValues,
  ): Promise<void> {
    if (property.type !== PropertyTypeValues.TEXT && values.text !== null) {
      throw new BadRequestException({
        label: 'Wrong Kind Of Value',
        detail: `"${property.name}" does not take free text.`,
        errors: [{ field: 'text', message: 'Does not fit the property' }],
      });
    }
    if (property.type === PropertyTypeValues.TEXT && values.valueIds.length > 0) {
      throw new BadRequestException({
        label: 'Wrong Kind Of Value',
        detail: `"${property.name}" is free text.`,
        errors: [{ field: 'valueIds', message: 'Does not fit the property' }],
      });
    }
    const distinct = _.uniq(values.valueIds);
    const known = await this.repository.findValueIdsOfProperty(property.propertyId, distinct);
    if (known.length !== distinct.length) {
      throw new BadRequestException({
        label: 'Unknown Value',
        detail: `One of the values is not a value of "${property.name}".`,
        errors: [{ field: 'valueIds', message: 'Unknown value' }],
      });
    }
    if (!isVariant && !property.isMultiValued && distinct.length > 1) {
      throw new BadRequestException({
        label: 'One Value Only',
        detail: `"${property.name}" holds one value. Mark it as a variant option to offer several.`,
        errors: [{ field: 'valueIds', message: 'One value only' }],
      });
    }
  }

  // Refuses dropping a value the offering's variants are made from
  private assertNotHeldByVariants(property: AppliedPropertyRow, dropped: OfferingPropertyValueRow[]): void {
    const held = dropped.filter((row) => row.variantCount > 0);
    if (held.length === 0) return;
    throw new ConflictException({
      label: 'Value In Use',
      detail: `${held.map((row) => `"${row.value}"`).join(', ')} of "${property.name}" ${held.length === 1 ? 'is' : 'are'} used by existing variants and cannot be removed. Remove those variants first.`,
    });
  }

  private async requireOffering(offeringId: string): Promise<OfferingPropertiesOffering> {
    const offering = await this.repository.findOffering(offeringId);
    if (!offering) throw new NotFoundException('Offering not found.');
    return offering;
  }
}
