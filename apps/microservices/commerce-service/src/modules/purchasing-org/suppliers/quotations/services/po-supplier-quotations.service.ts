import type { SupplierQuotationDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation.dto';
import { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';

@Injectable()
export class PoSupplierQuotationsService {
  constructor(private readonly quotations: SupplierQuotationsDomainService) {}

  // Returns one page of a supplier's quotations to the purchasing org, newest first unless the table sorts them
  findForTable(supplierId: string, state: TableState): Promise<{ result: SupplierQuotationDto[]; count: number }> {
    return this.quotations.findForTable(state, supplierId);
  }
}
