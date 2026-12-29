export interface ActivityAmount {
  value: string;
  currency: string;
}

// What an amount was and what it became, null for none
export interface ActivityAmountChange {
  from: ActivityAmount | null;
  to: ActivityAmount | null;
}

// Returns what an amount changed from and to, or null when it stayed
export function amountChangeBetween(
  from: ActivityAmount | null,
  to: ActivityAmount | null,
): ActivityAmountChange | null {
  if (from === null && to === null) return null;
  if (from !== null && to !== null && from.value === to.value && from.currency === to.currency) return null;
  return {
    from: from && { value: from.value, currency: from.currency },
    to: to && { value: to.value, currency: to.currency },
  };
}
