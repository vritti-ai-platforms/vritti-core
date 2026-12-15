import { IsIn } from 'class-validator';

export const StockTransferViewValues = {
  INCOMING: 'INCOMING',
  OUTGOING: 'OUTGOING',
} as const;
export type StockTransferView = (typeof StockTransferViewValues)[keyof typeof StockTransferViewValues];

export class StockTransfersTableQueryDto {
  // INCOMING lists the transfers to the site; OUTGOING those it supplies, once requested
  @IsIn(Object.values(StockTransferViewValues))
  view: StockTransferView;
}
