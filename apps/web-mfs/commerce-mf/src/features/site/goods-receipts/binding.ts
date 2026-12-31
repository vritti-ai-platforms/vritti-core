import { SITE_GOODS_RECEIPTS } from '@vritti/commerce-permissions/goods-receipts';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { buildSlug } from '@vritti/quantum-ui/slug';
import type { GoodsReceiptsBinding } from '@/components/goods-receipts/bindings';
import {
  GOODS_RECEIPT_LINE_ITEMS_TABLE_KEY,
  GOODS_RECEIPT_LINES_TABLE_KEY,
  GOODS_RECEIPT_LOT_LINES_TABLE_KEY,
  GOODS_RECEIPTS_TABLE_KEY,
  useAddGoodsReceiptLine,
  useAddGoodsReceiptLineItem,
  useAddGoodsReceiptLot,
  useCreateGoodsReceiptFromDelivery,
  useDeleteGoodsReceipt,
  useGoodsReceipt,
  useGoodsReceiptCounts,
  useGoodsReceiptItem,
  useGoodsReceiptItemQuants,
  useGoodsReceiptItemsCost,
  useGoodsReceiptLine,
  useGoodsReceiptLineItemsTable,
  useGoodsReceiptLinesByLotTable,
  useGoodsReceiptLinesTable,
  useGoodsReceiptLot,
  useGoodsReceiptLots,
  useGoodsReceiptsTable,
  useGoodsReceiptTree,
  usePostGoodsReceipt,
  useRemoveGoodsReceiptItem,
  useRemoveGoodsReceiptLine,
  useRemoveGoodsReceiptLineItem,
  useRemoveGoodsReceiptLot,
  useUpdateGoodsReceipt,
  useUpdateGoodsReceiptItem,
  useUpdateGoodsReceiptLine,
  useUpdateGoodsReceiptLot,
} from '@/hooks/site/goods-receipts';
import { supplierPath } from '@/utils/featurePaths';

// The session site's goods receipts
export const binding: GoodsReceiptsBinding = {
  permissions: SITE_GOODS_RECEIPTS,
  mrpEditPermission: SITE_INVENTORY_ITEMS.mrp.edit,
  selfInvoicePath: (paths, invoice) =>
    supplierPath(paths, invoice, `billing/${buildSlug(invoice.documentNumber, invoice.id)}`),
  spansSites: false,

  tableKey: GOODS_RECEIPTS_TABLE_KEY,
  tableSlug: 'commerce-site-goods-receipts',
  linesTableKey: GOODS_RECEIPT_LINES_TABLE_KEY,
  linesTableSlug: (id, itemId) => `goods-receipt-${id}-item-${itemId}-lines`,
  lotLinesTableKey: GOODS_RECEIPT_LOT_LINES_TABLE_KEY,
  lotLinesTableSlug: (id, itemId, lotId) => `goods-receipt-${id}-item-${itemId}-lot-${lotId}-lines`,
  lineItemsTableKey: GOODS_RECEIPT_LINE_ITEMS_TABLE_KEY,
  lineItemsTableSlug: (id, lineId) => `goods-receipt-${id}-line-${lineId}-items`,

  useTable: useGoodsReceiptsTable,
  useGoodsReceipt,
  useGoodsReceiptCounts,
  useTree: useGoodsReceiptTree,
  useCreateFromDelivery: useCreateGoodsReceiptFromDelivery,
  useUpdate: useUpdateGoodsReceipt,
  usePost: usePostGoodsReceipt,
  useDelete: useDeleteGoodsReceipt,

  useItemsCost: useGoodsReceiptItemsCost,
  useItemQuants: useGoodsReceiptItemQuants,
  useItem: useGoodsReceiptItem,
  useUpdateItem: useUpdateGoodsReceiptItem,
  useRemoveItem: useRemoveGoodsReceiptItem,

  useLots: useGoodsReceiptLots,
  useLot: useGoodsReceiptLot,
  useAddLot: useAddGoodsReceiptLot,
  useUpdateLot: useUpdateGoodsReceiptLot,
  useRemoveLot: useRemoveGoodsReceiptLot,

  useLinesTable: useGoodsReceiptLinesTable,
  useLotLinesTable: useGoodsReceiptLinesByLotTable,
  useLine: useGoodsReceiptLine,
  useAddLine: useAddGoodsReceiptLine,
  useUpdateLine: useUpdateGoodsReceiptLine,
  useRemoveLine: useRemoveGoodsReceiptLine,

  useLineItemsTable: useGoodsReceiptLineItemsTable,
  useAddLineItem: useAddGoodsReceiptLineItem,
  useRemoveLineItem: useRemoveGoodsReceiptLineItem,
};
