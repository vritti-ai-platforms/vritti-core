import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { GoodsReceiptLotData } from '@/schemas/goods-receipts';
import { getGoodsReceiptLot } from '@/services/legal-entity/goods-receipts.service';
import { GOODS_RECEIPT_LOT_KEY } from './keys';

// Fetches one lot of a goods receipt item
export function useGoodsReceiptLot(id: string, itemId: string, lotId: string) {
  return useQuery<GoodsReceiptLotData, AxiosError>({
    queryKey: GOODS_RECEIPT_LOT_KEY(id, itemId, lotId),
    queryFn: () => getGoodsReceiptLot(id, itemId, lotId),
  });
}
