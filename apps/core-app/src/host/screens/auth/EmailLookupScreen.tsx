import { usePushNavigator } from '@vritti/quantum-ui-native/hooks';
import { mapApiErrorsToForm } from '@vritti/quantum-ui-native/utils';
import { zodResolver } from '@vritti/quantum-ui-native/zod';
import { useForm } from 'react-hook-form';
import { VapLogo } from '../../components/VapLogo';
import { useLookupOrganizations } from '../../hooks/auth';
import { useAuthFlow } from '../../providers/AuthFlowProvider';
import type { AuthRoute } from '../../routes/auth/authRoutes';
import { type EmailLookupFormValues, emailLookupSchema } from '../../schemas/auth/emailLookup';
import { AuthLayout } from './components/AuthLayout';
import { EmailLookupForm } from './form/EmailLookupForm';

export const EmailLookupScreen = () => {
  const { deploymentBaseURL, setOrganizations } = useAuthFlow();
  const { push } = usePushNavigator<AuthRoute>();

  if (!deploymentBaseURL) {
    throw new Error('EmailLookupScreen requires a deployment to be selected first');
  }

  const form = useForm<EmailLookupFormValues>({
    resolver: zodResolver(emailLookupSchema),
    defaultValues: { email: '' },
  });

  const [lookupOrganizations, lookupResult] = useLookupOrganizations();

  const handleSubmit = async (values: EmailLookupFormValues) => {
    try {
      const result = await lookupOrganizations({ variables: { email: values.email } });
      // useLazyQuery may resolve with an `error` (errorPolicy) instead of throwing — handle both.
      if (result.error) {
        mapApiErrorsToForm(result.error, form);
        return;
      }
      if (!result.data) return;
      setOrganizations({ email: values.email, organizations: result.data.organizationsByEmail });
      push('OrgSelection');
    } catch (error) {
      mapApiErrorsToForm(error, form);
    }
  };

  return (
    <AuthLayout
      brand={<VapLogo height={64} />}
      title="Enter your email"
      hasFields
      description="We'll find the organizations you can sign in to"
    >
      <EmailLookupForm form={form} isSubmitting={lookupResult.loading} onSubmit={handleSubmit} />
    </AuthLayout>
  );
};
