import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { PurchaseOrderRow } from '../../repositories/purchase-orders.repository';
import { PurchaseOrderDto } from './purchase-order.dto';

export interface PurchaseOrderViewerRights {
  canApprove: boolean;
  canReject: boolean;
  canAddItemMrps: boolean;
}

export class PurchaseOrderDetailDto extends PurchaseOrderDto {
  approvalThreshold: CurrencyAmountDto;
  canApprove: boolean;
  canReject: boolean;
  // Whether its lines may name a new MRP instead of one of the item's
  canAddItemMrps: boolean;

  // Maps a PO for its detail page: the approval threshold in the currency of the supplier's purchasing-org record it was
  // copied from, else the PO's (zero when every total needs approval) and what the viewing user may do with its approval
  static fromDetail(row: PurchaseOrderRow, rights: PurchaseOrderViewerRights): PurchaseOrderDetailDto {
    const dto = Object.assign(new PurchaseOrderDetailDto(), PurchaseOrderDto.from(row));
    dto.approvalThreshold = CurrencyAmountDto.from(
      row.approvalThreshold ?? 0n,
      row.approvalCurrencyCode ?? row.currencyCode,
    );
    dto.canApprove = rights.canApprove;
    dto.canReject = rights.canReject;
    dto.canAddItemMrps = rights.canAddItemMrps;
    return dto;
  }
}
