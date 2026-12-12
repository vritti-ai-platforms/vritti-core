import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';

interface CourierUpdateLineProps {
  provider: string;
  lastCourierUpdateAt: string | null;
}

// Tells when the courier last sent an update for the shipment, or that none has come yet
export const CourierUpdateLine: React.FC<CourierUpdateLineProps> = ({ provider, lastCourierUpdateAt }) => {
  const fmt = useFormatters();

  return (
    <p className="text-muted-foreground text-sm">
      {lastCourierUpdateAt
        ? `Last update from ${provider}: ${fmt.dateTime(lastCourierUpdateAt).primary}`
        : `No update received from ${provider} yet. Press Refresh to check.`}
    </p>
  );
};
