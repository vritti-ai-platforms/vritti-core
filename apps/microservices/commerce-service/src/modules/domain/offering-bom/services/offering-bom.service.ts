import { Injectable } from '@nestjs/common';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ValidationException,
} from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { BOM_RULES, overDecimals } from '@/db/schema';
import type { OfferingBomLineDto } from '../dto/entity/offering-bom-line.dto';
import { VariantBomDto } from '../dto/entity/variant-bom.dto';
import type { AddBomLineDto, UpdateBomLineDto } from '../dto/request/bom-line.dto';
import type { UpsertBomDto } from '../dto/request/upsert-bom.dto';
import { type BomVariantRef, OfferingBomDomainRepository } from '../repositories/offering-bom.repository';

@Injectable()
export class OfferingBomDomainService {
  constructor(private readonly repository: OfferingBomDomainRepository) {}

  // Adds one component, refusing once the variant's fulfilment type is already satisfied
  async addLine(data: AddBomLineDto): Promise<SuccessResponseDto> {
    const variant = await this.requireReachableVariant(data.variantId);
    const rule = BOM_RULES[variant.fulfilmentType];

    if ((await this.repository.countLines(data.variantId)) >= rule.max) {
      throw new ConflictException({
        label: 'Too Many Components',
        detail: `"${variant.code}" already holds ${pluralize('component', rule.max, true)}, which is all its fulfilment type allows. Edit or remove one instead.`,
      });
    }

    await this.assertQuantitiesFit([{ uomId: data.uomId, quantity: data.quantity, field: 'quantity' }]);
    await this.repository.assertLineFree(data.variantId, data.inventoryItemId, data.uomId, variant.code);
    await this.repository.insertLine({
      variantId: data.variantId,
      inventoryItemId: data.inventoryItemId,
      quantity: data.quantity,
      uomId: data.uomId,
      sortOrder: await this.repository.nextSortOrder(data.variantId),
    });
    const mrpCleared = await this.repository.clearVariantMrp(data.variantId);
    return { success: true, message: `Component added to "${variant.code}".${mrpNote(mrpCleared)}` };
  }

  // Links the inventory item already carrying this variant's code, at quantity 1 in that item's own stocking unit.
  async addSuggested(variantId: string): Promise<SuccessResponseDto> {
    const variant = await this.requireReachableVariant(variantId);

    const suggestion = await this.repository.findInventoryItemBySku(variant.code);
    if (!suggestion) {
      throw new ConflictException({
        label: 'No Suggestion',
        detail: `No inventory item carries the code "${variant.code}", so there is nothing to link.`,
      });
    }

    const lines = await this.repository.findLines([variantId]);
    if (lines.some((line) => line.inventoryItemId === suggestion.id)) {
      throw new ConflictException({
        label: 'Already Linked',
        detail: `"${suggestion.name}" is already a component of "${variant.code}".`,
      });
    }

    return this.replace({
      variantId,
      lines: [
        ...lines.map((line) => ({
          inventoryItemId: line.inventoryItemId,
          quantity: line.quantity,
          uomId: line.uomId,
        })),
        { inventoryItemId: suggestion.id, quantity: 1, uomId: suggestion.uomId },
      ],
    });
  }

  // Re-quantifies a line, or moves it to a different unit of the same item
  async updateLine(data: UpdateBomLineDto): Promise<SuccessResponseDto> {
    const { line, variant } = await this.requireLine(data.id);
    await this.assertQuantitiesFit([
      { uomId: data.uomId ?? line.uomId, quantity: data.quantity ?? line.quantity, field: 'quantity' },
    ]);
    await this.repository.updateLine(line.id, { quantity: data.quantity, uomId: data.uomId });
    const mrpCleared = await this.repository.clearVariantMrp(variant.id);
    return { success: true, message: `Component updated on "${variant.code}".${mrpNote(mrpCleared)}` };
  }

  // Replaces a variant's bill of materials, then reconciles whether it can still be sold
  async replace(data: UpsertBomDto): Promise<SuccessResponseDto> {
    const variant = await this.requireReachableVariant(data.variantId);
    const rule = BOM_RULES[variant.fulfilmentType];

    if (data.lines.length > rule.max) {
      throw new BadRequestException({
        label: 'Too Many Components',
        detail: `A ${variant.fulfilmentType.toLowerCase()} variant takes ${rule.max === 1 ? 'exactly one component' : 'any number of components'}. Remove the extras, or change its fulfilment type.`,
      });
    }

    await this.assertQuantitiesFit(
      data.lines.map((line, index) => ({
        uomId: line.uomId,
        quantity: line.quantity,
        field: `lines.${index}.quantity`,
      })),
    );
    const deduped = new Map(data.lines.map((line) => [`${line.inventoryItemId}:${line.uomId}`, line]));
    const wasActive = await this.repository.isVariantActive(data.variantId);
    const deactivated = wasActive && deduped.size < rule.min;

    const mrpCleared = await this.repository.transaction(async () => {
      await this.repository.replaceLines(
        data.variantId,
        [...deduped.values()].map((line, index) => ({
          variantId: data.variantId,
          inventoryItemId: line.inventoryItemId,
          quantity: line.quantity,
          uomId: line.uomId,
          sortOrder: index,
        })),
      );
      // A variant that no longer meets its type's rule cannot stay available
      if (deactivated) await this.repository.setVariantInactive(data.variantId);
      return this.repository.clearVariantMrp(data.variantId);
    });

    return {
      success: true,
      message: `"${variant.code}" now has ${pluralize('component', deduped.size, true)}.${deactivated ? ' It was deactivated because it no longer has enough behind it.' : ''}${mrpNote(mrpCleared)}`,
    };
  }

  // A variant's components plus the inventory item already carrying its code.
  async findByVariant(variantId: string): Promise<VariantBomDto> {
    const variant = await this.requireReachableVariant(variantId);
    const [lines, suggestion] = await Promise.all([
      this.repository.findLines([variantId]) as Promise<OfferingBomLineDto[]>,
      this.repository.findInventoryItemBySku(variant.code),
    ]);
    return VariantBomDto.from(lines, suggestion ?? null);
  }

  // Whether an inventory item already carries this code.
  async findItemBySku(sku: string): Promise<{ id: string; name: string } | null> {
    const item = await this.repository.findInventoryItemBySku(sku);
    return item ? { id: item.id, name: item.name } : null;
  }

  // Removes one component, deactivating the variant if that drops it below its type's minimum
  async deleteLine(lineId: string): Promise<SuccessResponseDto> {
    const { line, variant } = await this.requireLine(lineId);
    const rule = BOM_RULES[variant.fulfilmentType];
    const remaining = (await this.repository.countLines(variant.id)) - 1;
    const deactivate = await this.repository.isVariantActive(variant.id);
    const willDeactivate = deactivate && remaining < rule.min;

    const mrpCleared = await this.repository.transaction(async () => {
      await this.repository.deleteLine(line.id);
      if (willDeactivate) await this.repository.setVariantInactive(variant.id);
      return this.repository.clearVariantMrp(variant.id);
    });

    return {
      success: true,
      message: `Component removed from "${variant.code}".${willDeactivate ? ' It was deactivated because it no longer has enough behind it.' : ''}${mrpNote(mrpCleared)}`,
    };
  }

  // A line is addressed by its own id, so its variant is loaded with it
  private async requireLine(lineId: string) {
    const line = await this.repository.findLine(lineId);
    if (!line) throw new NotFoundException('Component not found.');
    const variant = await this.requireReachableVariant(line.variantId);
    return { line, variant };
  }

  // Refuses quantities with more decimals than their units take, naming every one on its own field
  private async assertQuantitiesFit(lines: { uomId: string; quantity: number; field: string }[]): Promise<void> {
    const units = new Map(
      (await this.repository.findUnits(lines.map((line) => line.uomId))).map((unit) => [unit.id, unit]),
    );
    const errors = lines.flatMap((line) => {
      const unit = units.get(line.uomId);
      return unit ? overDecimals([line], unit) : [];
    });
    if (errors.length > 0) throw new ValidationException({ label: 'Too Many Decimals', errors });
  }

  private async requireReachableVariant(variantId: string): Promise<BomVariantRef> {
    const variant = await this.repository.findVariant(variantId);
    if (!variant) throw new NotFoundException('Variant not found.');
    return variant;
  }
}

// What a write that changed what a variant is made of adds when the variant held an MRP for what it was made of before
function mrpNote(cleared: boolean): string {
  return cleared ? ' Its MRP was cleared; set it again.' : '';
}
