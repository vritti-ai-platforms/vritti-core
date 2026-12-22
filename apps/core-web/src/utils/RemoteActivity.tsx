import { loadRemote } from '@module-federation/enhanced/runtime';
import { ActivityFeedSkeleton } from '@vritti/quantum-ui/ActivityFeed';
import { type ComponentType, lazy, Suspense } from 'react';

// What a microservice's activity tab shows when its MF cannot be reached
function Unavailable() {
  return <p className="text-sm text-muted-foreground">This activity can't be shown right now.</p>;
}

// A microservice's activity feed for the signed-in user, loaded from the module its MF exposes so the host keeps no copy
function remoteActivity(moduleId: string, exportName: string): ComponentType {
  const Remote = lazy(async (): Promise<{ default: ComponentType }> => {
    try {
      const exposed = await loadRemote<Record<string, ComponentType>>(moduleId);
      const component = exposed?.[exportName];
      if (component) return { default: component };
      console.error(`[RemoteActivity] ${moduleId} does not export ${exportName}`);
    } catch (error) {
      console.error(`[RemoteActivity] Failed to load ${moduleId}:`, error);
    }
    return { default: Unavailable };
  });

  return () => (
    <Suspense fallback={<ActivityFeedSkeleton />}>
      <Remote />
    </Suspense>
  );
}

export const CommerceUserActivity = remoteActivity('commerce/Activity/User', 'UserActivity');
