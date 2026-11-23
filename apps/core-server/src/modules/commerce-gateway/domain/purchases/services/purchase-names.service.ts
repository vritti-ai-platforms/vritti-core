import type { PurchaseOrderDetailResponseDto } from '@commerce/purchase-orders/dto/response/purchase-order-detail-response.dto';
import { UserDomainService } from '@domain/user/services/user.service';
import { Injectable } from '@nestjs/common';
import { OwnerNameService } from '@/owner-names/owner-name.service';
import type { PurchaseDetailResponseDto } from '../dto/response/purchase-detail-response.dto';

export type UnnamedPurchase = Omit<PurchaseDetailResponseDto, 'siteName' | 'siteCode'>;

type PurchaseOrderApprovalNames = Pick<
  PurchaseOrderDetailResponseDto,
  'sendRequestedByName' | 'approvedByName' | 'rejectedByName'
>;

export type UnnamedPurchaseOrderDetail = Omit<PurchaseOrderDetailResponseDto, keyof PurchaseOrderApprovalNames>;

@Injectable()
export class PurchaseNamesService {
  constructor(
    private readonly ownerNames: OwnerNameService,
    private readonly userService: UserDomainService,
  ) {}

  // Fills a purchase's site name and code
  async withSiteName(orgId: string, purchase: UnnamedPurchase): Promise<PurchaseDetailResponseDto> {
    const [named] = await this.ownerNames.withSiteNames(orgId, [purchase]);
    return named;
  }

  // Fills who last asked to send a purchase order, approved it and last rejected it from one batched user lookup
  async withOrderApprovalNames<T extends UnnamedPurchaseOrderDetail>(
    orgId: string,
    po: T,
  ): Promise<T & PurchaseOrderApprovalNames> {
    const userIds = PurchaseNamesService.present([po.sendRequestedBy, po.approvedBy, po.rejectedBy]);
    const names = userIds.length > 0 ? await this.userService.findNamesByIds(orgId, userIds) : new Map();
    return {
      ...po,
      sendRequestedByName: PurchaseNamesService.nameOf(po.sendRequestedBy, names),
      approvedByName: PurchaseNamesService.nameOf(po.approvedBy, names),
      rejectedByName: PurchaseNamesService.nameOf(po.rejectedBy, names),
    };
  }

  // Drops the missing user ids
  private static present(userIds: (string | null | undefined)[]): string[] {
    return userIds.filter((id): id is string => Boolean(id));
  }

  // Returns the name of a user, or null when there is no user or it is no longer in the organization
  private static nameOf(userId: string | null, names: Map<string, string>): string | null {
    return userId ? (names.get(userId) ?? null) : null;
  }
}
