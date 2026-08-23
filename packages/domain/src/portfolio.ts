export type TransactionType = 'buy' | 'sell';

export interface Transaction {
  type: TransactionType;
  quantity: string;
  price: string;
  currency: string;
  fee?: string;
}

export interface PositionState {
  instrumentId: string;
  quantity: string;
  costBasis: string;
  averageCost: string;
  currency: string;
}

/** Placeholder — implemented in Phase 3 */
export function applyTransactions(
  _transactions: Transaction[],
): PositionState[] {
  return [];
}
