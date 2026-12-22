import type { Issue } from '@vritti/quantum-ui/IssuesIndicator';
import {
  type PurchaseItemProblem,
  type PurchaseItemProblemCode,
  PurchaseItemProblemCodeValues,
} from '@/schemas/purchases';

const PROBLEM_TITLES: Record<PurchaseItemProblemCode, string> = {
  PURCHASING_BLOCKED: 'Purchasing blocked',
  LATE_TO_ORDER: 'Late to order',
};

// A purchase item's problems as issues: a blocked item can't be bought, a late one needs ordering now
export function purchaseItemIssues(problems: PurchaseItemProblem[]): Issue[] {
  return problems.map((problem) => ({
    id: problem.code,
    title: PROBLEM_TITLES[problem.code],
    detail: problem.detail,
    severity: problem.code === PurchaseItemProblemCodeValues.PURCHASING_BLOCKED ? 'critical' : 'warning',
  }));
}
