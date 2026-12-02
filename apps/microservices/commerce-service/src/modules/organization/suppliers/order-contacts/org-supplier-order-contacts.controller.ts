import type { PartyRelationshipDto } from '@domain/party-relationships/dto/entity/party-relationship.dto';
import { AddSupplierOrderContactDto } from '@domain/suppliers/dto/request/add-supplier-order-contact.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgSupplierOrderContactsService } from './services/org-supplier-order-contacts.service';

@Controller()
export class OrgSupplierOrderContactsController {
  private readonly logger = new Logger(OrgSupplierOrderContactsController.name);

  constructor(private readonly service: OrgSupplierOrderContactsService) {}

  // Makes one of the supplier company's contacts handle its ordering
  @MessagePattern({ cmd: 'org.suppliers.orderContacts.add' })
  add(@Payload() dto: AddSupplierOrderContactDto): Promise<SuccessResponseDto> {
    this.logger.log(
      `org.suppliers.orderContacts.add — supplierId: ${dto.supplierId}, relationshipId: ${dto.relationshipId}`,
    );
    return this.service.add(dto);
  }

  // Returns the supplier company's contacts who handle its ordering
  @MessagePattern({ cmd: 'org.suppliers.orderContacts.list' })
  findForSupplier(@Payload() data: { supplierId: string }): Promise<PartyRelationshipDto[]> {
    this.logger.log(`org.suppliers.orderContacts.list — supplierId: ${data.supplierId}`);
    return this.service.findForSupplier(data.supplierId);
  }
}
