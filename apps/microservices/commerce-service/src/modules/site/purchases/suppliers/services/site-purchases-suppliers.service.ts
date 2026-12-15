import { Injectable } from '@nestjs/common';
import type {
  PurchaseSupplierDocumentsDto,
  PurchaseSupplierSummaryDto,
} from '@/modules/purchasing-org/purchases/suppliers/dto/entity/purchase-supplier-summary.dto';
import { PurchasesSuppliersService } from '@/modules/purchasing-org/purchases/suppliers/services/purchases-suppliers.service';

@Injectable()
export class SitePurchasesSuppliersService {
  constructor(private readonly purchasingOrgSuppliersService: PurchasesSuppliersService) {}

  // Returns one row per supplier the site's items on a purchase are allocated to, with how far its allocations got and
  // the site's POs scheduled for the purchase
  findSummary(id: string): Promise<PurchaseSupplierSummaryDto[]> {
    return this.purchasingOrgSuppliersService.findSummary(id);
  }

  // Returns the documents of each supplier on a purchase that the site sees: its POs scheduled for the purchase and the
  // deliveries, receipts and invoices on them
  findDocuments(id: string): Promise<PurchaseSupplierDocumentsDto[]> {
    return this.purchasingOrgSuppliersService.findDocuments(id);
  }
}
