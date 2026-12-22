import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import type { MenuItem } from '@vritti/quantum-ui/DropdownMenu';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { CircleCheck, CircleX, Send, Undo2 } from 'lucide-react';
import type React from 'react';
import { type PurchaseActions, PurchaseApprovalStatusValues, type PurchaseDetail } from '@/schemas/purchases';
import type { ProcessingPurchasesBinding, PurchasesBinding } from './bindings';
import { RejectPurchaseDialog } from './forms/RejectPurchaseDialog';
import { ownerSite } from './purchaseState';

// One approval step: what it is called, its icon, the permission it needs, why it can't run (null when it may) and what
// it does once confirmed
interface ApprovalStep {
  id: 'submit' | 'withdraw' | 'approve' | 'reject';
  label: string;
  icon: typeof Send;
  permission: string;
  blocker: string | null;
  run: () => void;
}

// The approval steps of the purchase in the header: the one that comes next as a button, the others in the Actions menu,
// and the reject dialog
export interface PurchaseApproval {
  primary: React.ReactNode;
  menuItems: MenuItem[];
  dialogs: React.ReactNode;
}

// The step as the header's one approval button
function stepButton(step: ApprovalStep, variant: 'default' | 'outline'): React.ReactNode {
  const Icon = step.icon;
  return (
    <Button
      size="sm"
      variant={variant}
      permission={step.permission}
      startAdornment={<Icon className="size-4" />}
      disabled={step.blocker !== null}
      disabledTip={step.blocker ?? undefined}
      onClick={step.run}
    >
      {step.label}
    </Button>
  );
}

// The steps as Actions menu entries, after a separator
function stepMenuItems(steps: ApprovalStep[]): MenuItem[] {
  if (steps.length === 0) return [];
  return [
    ...steps.map(
      (step): MenuItem => ({
        type: 'item',
        id: step.id,
        icon: step.icon,
        label: step.label,
        permission: step.permission,
        disabled: step.blocker !== null,
        disabledTip: step.blocker ?? undefined,
        onClick: step.run,
      }),
    ),
    { type: 'separator' },
  ];
}

// Submitting and withdrawing a purchase the workspace raised, each confirmed first
function useSubmitSteps(binding: PurchasesBinding, purchase: PurchaseDetail, actions: PurchaseActions) {
  const confirm = useConfirm();
  const submitMutation = binding.submitting.useSubmit();
  const withdrawMutation = binding.submitting.useWithdraw();
  const submit: ApprovalStep = {
    id: 'submit',
    label: 'Submit',
    icon: Send,
    permission: binding.permissions.edit,
    blocker: actions.blockers.submit,
    run: () => {
      void confirm({
        title: `Submit "${purchase.purchaseNumber}" for approval?`,
        description:
          'It waits for approval. You can’t change it while it waits, unless you withdraw it, and once approved it is fixed.',
        confirmLabel: 'Submit',
        onConfirm: () => submitMutation.mutateAsync({ id: purchase.id }),
      });
    },
  };
  const withdraw: ApprovalStep = {
    id: 'withdraw',
    label: 'Withdraw',
    icon: Undo2,
    permission: binding.permissions.edit,
    blocker: actions.blockers.withdraw,
    run: () => {
      void confirm({
        title: `Withdraw "${purchase.purchaseNumber}"?`,
        description: 'It goes back to a draft you can change, and leaves the approvals.',
        confirmLabel: 'Withdraw',
        onConfirm: () => withdrawMutation.mutateAsync({ id: purchase.id }),
      });
    },
  };
  return { submit, withdraw };
}

// A site's approval step on a purchase it raised, until it is approved: Submit a draft or rejected one, Withdraw a
// submitted one — one at a time, as the header's button
export function useSiteApproval(
  binding: PurchasesBinding,
  purchase: PurchaseDetail,
  actions: PurchaseActions,
): PurchaseApproval {
  const { submit, withdraw } = useSubmitSteps(binding, purchase, actions);
  if (ownerSite(purchase) === null || purchase.approvalStatus === PurchaseApprovalStatusValues.APPROVED) {
    return { primary: null, menuItems: [], dialogs: null };
  }
  const isSubmitted = purchase.approvalStatus === PurchaseApprovalStatusValues.SUBMITTED;
  return {
    primary: isSubmitted ? stepButton(withdraw, 'outline') : stepButton(submit, 'default'),
    menuItems: [],
    dialogs: null,
  };
}

// The purchasing organization's approval steps until a purchase is approved, the next one as the header's button and the
// rest in the Actions menu: its own draft or rejected purchase it submits (or approves directly from the menu), a
// submitted one it approves (rejecting or withdrawing it from the menu), and a site's it approves, submitted or not
// (rejecting a submitted one from the menu)
export function usePurchasingOrgApproval(
  binding: ProcessingPurchasesBinding,
  purchase: PurchaseDetail,
  actions: PurchaseActions,
): PurchaseApproval {
  const confirm = useConfirm();
  const rejectDialog = useDialog();
  const approveMutation = binding.processing.useApprove();
  const { submit, withdraw } = useSubmitSteps(binding, purchase, actions);
  if (purchase.approvalStatus === PurchaseApprovalStatusValues.APPROVED) {
    return { primary: null, menuItems: [], dialogs: null };
  }
  const { permissions } = binding.processing;
  const approve: ApprovalStep = {
    id: 'approve',
    label: 'Approve',
    icon: CircleCheck,
    permission: permissions.approve,
    blocker: actions.blockers.approve,
    run: () => {
      void confirm({
        title: `Approve "${purchase.purchaseNumber}"?`,
        description: 'It is fixed from now on, and you can allocate, quote, set order dates and release it.',
        confirmLabel: 'Approve',
        onConfirm: () => approveMutation.mutateAsync({ id: purchase.id }),
      });
    },
  };
  const reject: ApprovalStep = {
    id: 'reject',
    label: 'Reject',
    icon: CircleX,
    permission: permissions.approve,
    blocker: actions.blockers.reject,
    run: rejectDialog.open,
  };
  const isSubmitted = purchase.approvalStatus === PurchaseApprovalStatusValues.SUBMITTED;
  const isOwn = ownerSite(purchase) === null;
  const [next, ...others]: ApprovalStep[] = isSubmitted
    ? isOwn
      ? [approve, reject, withdraw]
      : [approve, reject]
    : isOwn
      ? [submit, approve]
      : [approve];
  return {
    primary: stepButton(next, 'default'),
    menuItems: stepMenuItems(others),
    dialogs: (
      <Dialog
        handle={rejectDialog}
        icon={CircleX}
        title={`Reject "${purchase.purchaseNumber}"`}
        description="It goes back with your reason, to be changed and submitted again."
        content={(close) => (
          <RejectPurchaseDialog binding={binding} purchase={purchase} onSuccess={close} onCancel={close} />
        )}
      />
    ),
  };
}
