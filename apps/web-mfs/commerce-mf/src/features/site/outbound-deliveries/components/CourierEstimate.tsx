import { cn } from '@vritti/quantum-ui/cn';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import { useTheme } from '@vritti/quantum-ui/hooks';
import { minorToMajor } from '@vritti/quantum-ui/money';
import type { OutboundDeliveryCourierOption } from '@/schemas/outbound-deliveries';

const PROVIDER_NAME: Record<string, string> = { shadowfax: 'Shadowfax', delhivery: 'Delhivery' };

// The courier's own name, e.g. Shadowfax
export function courierName(providerCode: string): string {
  return PROVIDER_NAME[providerCode] ?? providerCode;
}

// The courier account under its name: the account's label, and Test when it is the provider's test system
export function courierAccountLabel(courier: Pick<OutboundDeliveryCourierOption, 'label' | 'mode'>): string {
  return `${courier.label}${courier.mode === 'TEST' ? ' (Test)' : ''}`;
}

// A courier account as staff read it: the provider, the account's label, and Test when it is the provider's test system
export function courierLabel(courier: Pick<OutboundDeliveryCourierOption, 'providerCode' | 'label' | 'mode'>): string {
  return `${courierName(courier.providerCode)} · ${courierAccountLabel(courier)}`;
}

// A courier's amount in minor units as money to format; null when the courier gave none
export function courierMoney(minor: number | null, currencyCode: CurrencyCode): CurrencyValue | null {
  if (minor === null) return null;
  return { currency: currencyCode, value: minorToMajor(String(minor), currencyCode) };
}

// The courier's logo for the active theme, falling back to the light one; nothing when none is on file
export const CourierLogo = ({
  courier,
  className,
}: {
  courier: Pick<OutboundDeliveryCourierOption, 'providerCode' | 'logoLightUrl' | 'logoDarkUrl'>;
  className?: string;
}) => {
  const { theme } = useTheme();
  const src = theme === 'dark' ? (courier.logoDarkUrl ?? courier.logoLightUrl) : courier.logoLightUrl;
  if (!src) return null;
  return (
    <img
      src={src}
      alt={courierName(courier.providerCode)}
      className={cn('shrink-0 rounded object-contain', className)}
    />
  );
};
