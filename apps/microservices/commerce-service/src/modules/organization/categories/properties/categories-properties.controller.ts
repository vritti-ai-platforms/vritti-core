import type { CategoryPropertyDto } from '@domain/category-properties/dto/entity/category-property.dto';
import { AddCategoryPropertyDto } from '@domain/category-properties/dto/request/add-category-property.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { CategoriesPropertiesService } from './services/categories-properties.service';

@Controller()
export class CategoriesPropertiesController {
  private readonly logger = new Logger(CategoriesPropertiesController.name);

  constructor(private readonly service: CategoriesPropertiesService) {}

  // Attaches a property to a category
  @MessagePattern({ cmd: 'org.categories.properties.add' })
  add(@Payload() dto: AddCategoryPropertyDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`categories.properties.add — categoryId: ${dto.categoryId}, propertyId: ${dto.propertyId}`);
    return this.service.add(dto);
  }

  // Returns the properties a category's offerings get, its own and those from the categories above it
  @MessagePattern({ cmd: 'org.categories.properties.list' })
  list(@Payload() data: { categoryId: string }): Promise<CategoryPropertyDto[]> {
    this.logger.log(`categories.properties.list — categoryId: ${data.categoryId}`);
    return this.service.list(data.categoryId);
  }

  // Takes a property off a category
  @MessagePattern({ cmd: 'org.categories.properties.remove' })
  remove(@Payload() data: { categoryId: string; id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`categories.properties.remove — categoryId: ${data.categoryId}, id: ${data.id}`);
    return this.service.remove(data.categoryId, data.id);
  }
}
