import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useConfirm } from '@vritti/quantum-ui/hooks';
import { Send, Undo2 } from 'lucide-react';
import type React from 'react';
import type { QuotationSlotProps } from '@/components/suppliers/bindings';

// Whether the quotation is posted as the purchasing organization's prices: posting writes them from its start date,
// removing the posting takes them back
export const QuotationPostingsTab: React.FC<QuotationSlotProps> = ({ authoring, supplierId, quotation }) => {
  const confirm = useConfirm();
  const postMutation = authoring.usePost(supplierId, quotation.id);
  const removeMutation = authoring.useRemovePosting(supplierId, quotation.id);
  const ownerTip = `Owned by ${quotation.purchasingOrganizationName}`;

  const handlePost = async () => {
    const confirmed = await confirm({
      title: `Post quotation "${quotation.quotationNumber}"?`,
      description:
        "Every line becomes the purchasing organization's price from the quotation's start date. Items the supplier does not have yet are added.",
      confirmLabel: 'Post',
    });
    if (confirmed) postMutation.mutate();
  };

  if (!quotation.postedAt) {
    return (
      <Empty
        icon={<Send />}
        title="Not posted yet"
        description="Post the quotation to make its lines the purchasing organization's prices from the start date."
        action={
          <Button
            size="sm"
            permission={authoring.permissions.post}
            startAdornment={<Send className="size-4" />}
            onClick={handlePost}
            isLoading={postMutation.isPending}
            disabled={!quotation.canWrite || quotation.items.length === 0}
            disabledTip={quotation.canWrite ? 'Add lines before posting the quotation' : ownerTip}
          >
            Post Quotation
          </Button>
        }
      />
    );
  }

  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-6">
        <div className="grid grid-cols-2 gap-6">
          <DetailField label="Posted" type="dateTime" value={quotation.postedAt} />
          <DetailField label="Prices" type="string" value="The purchasing organization's" />
        </div>
        <Button
          size="sm"
          variant="destructive"
          permission={authoring.permissions.post}
          startAdornment={<Undo2 className="size-4" />}
          disabled={!quotation.canWrite}
          disabledTip={ownerTip}
          isLoading={removeMutation.isPending}
          onClick={async () => {
            const confirmed = await confirm({
              title: 'Remove the posting?',
              description:
                "The quotation's prices are deleted, even those already in effect, and the prices they replaced apply again.",
              confirmLabel: 'Remove',
              variant: 'destructive',
            });
            if (confirmed) removeMutation.mutate();
          }}
        >
          Remove Posting
        </Button>
      </CardContent>
    </Card>
  );
};
