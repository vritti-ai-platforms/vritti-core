import { Badge } from '@vritti/quantum-ui/Badge';
import type { Issue } from '@vritti/quantum-ui/IssuesIndicator';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import {
  QUOTATION_LINE_PROBLEM_LABELS,
  QUOTATION_LINE_PROBLEMS_BLOCKING_EVERY_POSTING,
  type QuotationLineProblem,
} from '@/schemas/quotations';

// A line's problems as issues, each naming the sites it holds at; one stopping every posting is critical, a same-day
// price is for information
export function quotationLineIssues(problems: QuotationLineProblem[]): Issue[] {
  return problems.map((problem) => ({
    id: problem.code,
    title: QUOTATION_LINE_PROBLEM_LABELS[problem.code],
    detail:
      problem.sites.length > 0
        ? `${problem.message} ${problem.sites.map((site) => site.siteName).join(', ')}.`
        : problem.message,
    severity: QUOTATION_LINE_PROBLEMS_BLOCKING_EVERY_POSTING.includes(problem.code) ? 'critical' : 'info',
  }));
}

// How many lines have a problem, or nothing when none do
export const QuotationProblemLineCount = ({ count }: { count: number }) =>
  count > 0 ? <Badge variant="warning">{`${pluralize('line', count, true)} with problems`}</Badge> : null;
