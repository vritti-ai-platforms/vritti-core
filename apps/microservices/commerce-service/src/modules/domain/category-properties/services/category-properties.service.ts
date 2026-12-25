import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { CategoryPropertyDto } from '../dto/entity/category-property.dto';
import type { AddCategoryPropertyDto } from '../dto/request/add-category-property.dto';
import { CategoryPropertiesDomainRepository } from '../repositories/category-properties.repository';

@Injectable()
export class CategoryPropertiesDomainService {
  private readonly logger = new Logger(CategoryPropertiesDomainService.name);

  constructor(private readonly repository: CategoryPropertiesDomainRepository) {}

  // Attaches a property to a category, reaching every offering in it and in the categories below it
  async add(data: AddCategoryPropertyDto): Promise<CreateResponseDto<{ id: string }>> {
    const category = await this.repository.findCategory(data.categoryId);
    if (!category) throw new NotFoundException('Category not found.');
    const property = await this.repository.findProperty(data.propertyId);
    if (!property) throw new NotFoundException('Property not found.');
    if (!property.isActive) {
      throw new BadRequestException({
        label: 'Property Inactive',
        detail: `"${property.name}" is inactive. Activate it or pick another property.`,
        errors: [{ field: 'propertyId', message: 'Property inactive' }],
      });
    }

    const applied = await this.repository.findApplied(data.categoryId);
    const already = applied.find((row) => row.propertyId === data.propertyId);
    if (already) {
      throw new ConflictException({
        label: 'Already Attached',
        detail:
          already.categoryId === data.categoryId
            ? `"${property.name}" is already on "${category.name}".`
            : `"${category.name}" already gets "${property.name}" from "${already.categoryName}".`,
        errors: [{ field: 'propertyId', message: 'Already attached' }],
      });
    }

    const created = await this.repository.create({
      categoryId: data.categoryId,
      propertyId: data.propertyId,
      sortOrder: await this.repository.nextSortOrder(data.categoryId),
    });
    this.logger.log(`Attached property ${property.name} to category ${category.name}`);
    return { success: true, message: `"${property.name}" added to "${category.name}".`, data: { id: created.id } };
  }

  // Returns the properties a category's offerings get: its own and those of every category above it
  async list(categoryId: string): Promise<CategoryPropertyDto[]> {
    if (!(await this.repository.findCategory(categoryId))) throw new NotFoundException('Category not found.');
    const applied = await this.repository.findApplied(categoryId);
    return applied.map((row) => CategoryPropertyDto.from(row, categoryId));
  }

  // Takes a property off a category; the values offerings hold for it stay stored and stop being shown
  async remove(categoryId: string, id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing || existing.categoryId !== categoryId) throw new NotFoundException('Category property not found.');
    const property = await this.repository.findProperty(existing.propertyId);
    await this.repository.delete(id);
    this.logger.log(`Detached property ${existing.propertyId} from category ${existing.categoryId}`);
    return { success: true, message: property ? `"${property.name}" removed.` : 'Property removed.' };
  }
}
