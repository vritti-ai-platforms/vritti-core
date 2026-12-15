export const StockTransferActionValues = {
  EDIT: 'EDIT',
  REQUEST: 'REQUEST',
  CANCEL: 'CANCEL',
  DELETE: 'DELETE',
  RECEIVE: 'RECEIVE',
  ISSUE: 'ISSUE',
} as const;
export type StockTransferAction = (typeof StockTransferActionValues)[keyof typeof StockTransferActionValues];

export type StockTransferBlockers = Record<Lowercase<StockTransferAction>, string | null>;

export class StockTransferActionsDto {
  availableActions: StockTransferAction[];
  blockers: StockTransferBlockers;

  // Shapes the actions the transfer offers the caller's site and why the others are blocked
  static from(availableActions: StockTransferAction[], blockers: StockTransferBlockers): StockTransferActionsDto {
    const dto = new StockTransferActionsDto();
    dto.availableActions = availableActions;
    dto.blockers = blockers;
    return dto;
  }
}
