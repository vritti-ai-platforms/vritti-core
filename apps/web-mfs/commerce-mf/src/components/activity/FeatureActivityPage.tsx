import type { CommerceActivityParamsByAction } from '@vritti/commerce-activities';
import { ActivityTab } from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import { Empty } from '@vritti/quantum-ui/Empty';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { PermissionGate, PermissionLockIcon } from '@vritti/quantum-ui/PermissionGate';
import { ArrowLeft } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import { commerceActivityEntry } from '@/components/activity/commerceActivityEntry';

interface FeatureActivityPageProps {
  title: string;
  description: string;
  feedPath: string;
  slug: string;
  queryKey: readonly unknown[];
  permission: string;
  emptyDescription: string;
}

// Shows what everyone did in one feature's records, newest first, with Back returning to the feature's page
export const FeatureActivityPage: React.FC<FeatureActivityPageProps> = ({
  title,
  description,
  feedPath,
  slug,
  queryKey,
  permission,
  emptyDescription,
}) => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button
            variant="outline"
            startAdornment={<ArrowLeft className="size-4" />}
            onClick={() => navigate('..', { relative: 'path' })}
          >
            Back
          </Button>
        }
      />
      <PermissionGate
        permission={permission}
        fallback={({ reason, title: lockTitle, tip }) => (
          <Empty icon={<PermissionLockIcon reason={reason} />} title={lockTitle} description={tip} />
        )}
      >
        <ActivityTab<CommerceActivityParamsByAction>
          feedPath={feedPath}
          slug={slug}
          queryKey={queryKey}
          entryOf={commerceActivityEntry}
          emptyDescription={emptyDescription}
        />
      </PermissionGate>
    </div>
  );
};
