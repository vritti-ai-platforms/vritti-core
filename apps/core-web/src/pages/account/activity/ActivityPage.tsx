import { Button } from '@vritti/quantum-ui/Button';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import type { TabItem } from '@vritti/quantum-ui/Tabs';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CommerceUserActivity } from '../../../utils/RemoteActivity';

// One tab per microservice that records what its users do, each its own MF's feed
const tabs: TabItem[] = [{ value: 'commerce', label: 'Commerce', content: <CommerceUserActivity /> }];

// The signed-in user's activity; Back returns to the page they came from, or the workspaces when they opened it directly
export const ActivityPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const cameFromApp = location.key !== 'default';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity"
        description="What you did, in the records this workspace can see"
        actions={
          <Button
            variant="outline"
            startAdornment={<ArrowLeft className="size-4" />}
            onClick={() => (cameFromApp ? navigate(-1) : navigate('/'))}
          >
            Back
          </Button>
        }
      />
      <Tabs tabs={tabs} defaultValue="commerce" />
    </div>
  );
};
