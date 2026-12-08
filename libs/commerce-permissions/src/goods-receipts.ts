// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const GOODS_RECEIPTS_FEATURE = 'goods-receipts';

export const LE_GOODS_RECEIPTS = {
  featureCode: GOODS_RECEIPTS_FEATURE,
  view: 'le.goods-receipts.view',
  add: 'le.goods-receipts.add',
  edit: 'le.goods-receipts.edit',
  delete: 'le.goods-receipts.delete',
  // Posts the receipt: its stock lands at the site and its purchase order's received quantities move
  post: 'le.goods-receipts.post',
} as const;

export const SITE_GOODS_RECEIPTS = {
  featureCode: GOODS_RECEIPTS_FEATURE,
  view: 'site.goods-receipts.view',
  add: 'site.goods-receipts.add',
  edit: 'site.goods-receipts.edit',
  delete: 'site.goods-receipts.delete',
  // Posts the receipt: its stock lands at the site and its purchase order's received quantities move
  post: 'site.goods-receipts.post',
} as const;
