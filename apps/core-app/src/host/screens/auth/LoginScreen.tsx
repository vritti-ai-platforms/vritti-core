import { StackActions, useNavigation } from '@react-navigation/native';
import { Button } from '@vritti/quantum-ui-native/Button';
import { Text } from '@vritti/quantum-ui-native/Text';
import { mapApiErrorsToForm, setMobileBaseURL } from '@vritti/quantum-ui-native/utils';
import { zodResolver } from '@vritti/quantum-ui-native/zod';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useLogin } from '../../hooks/auth';
import { useAuthFlow } from '../../providers/AuthFlowProvider';
import { useAuth } from '../../providers/AuthProvider';
import type { AuthRoute } from '../../routes/auth/authRoutes';
import { type LoginFormValues, loginSchema } from '../../schemas/auth/login';
import { buildOrganizationApiBaseURL } from '../../services/auth';
import { AuthLayout } from './components/AuthLayout';
import { OrganizationBrand } from './components/OrganizationBrand';
import { LoginForm } from './form/LoginForm';

export const LoginScreen = () => {
  const { beginStatusConfirmation } = useAuth();
  const { deploymentBaseURL, email, organizations, organizationId } = useAuthFlow();
  const navigation = useNavigation();
  const organization = organizations.find((item) => item.id === organizationId);
  const [isPreparingTenantURL, setIsPreparingTenantURL] = React.useState(true);

  if (!deploymentBaseURL || !email || !organization) {
    throw new Error('LoginScreen requires an organization to be selected first');
  }

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email, password: '' },
  });

  const [login, loginResult] = useLogin({
    onCompleted: () => {
      beginStatusConfirmation();
    },
  });

  React.useEffect(() => {
    let active = true;

    const configureTenantURL = async () => {
      setIsPreparingTenantURL(true);
      form.clearErrors('root');

      try {
        const tenantBaseURL = buildOrganizationApiBaseURL(deploymentBaseURL, organization.subdomain);
        await setMobileBaseURL(tenantBaseURL);
      } catch {
        if (active) {
          form.setError('root', {
            type: 'Workspace Unavailable',
            message: 'Unable to prepare the organization URL. Please go back and try again.',
          });
        }
      } finally {
        if (active) {
          setIsPreparingTenantURL(false);
        }
      }
    };

    configureTenantURL();

    return () => {
      active = false;
    };
  }, [deploymentBaseURL, organization.subdomain, form]);

  const handleSubmit = async (values: LoginFormValues) => {
    if (isPreparingTenantURL) return;
    try {
      await login({
        variables: {
          input: {
            email: values.email,
            password: values.password,
            organizationId: organization.id,
          },
        },
      });
    } catch (error) {
      // The email has no field on this screen, so what is wrong with it shows under the password
      mapApiErrorsToForm(error, form, { fieldMapping: { email: 'password' } });
    }
  };

  return (
    <AuthLayout
      brand={<OrganizationBrand organization={organization} />}
      title="Sign in"
      hasFields
      description={
        <View className="flex-row flex-wrap items-center justify-center">
          <Text className="text-base text-muted-foreground">{email}</Text>
          <Button
            variant="link"
            size="sm"
            className="px-2"
            onPress={() => navigation.dispatch(StackActions.popTo('EmailLookup' satisfies AuthRoute))}
          >
            <Text>Change</Text>
          </Button>
        </View>
      }
    >
      <LoginForm
        form={form}
        isSubmitting={loginResult.loading}
        isPreparingTenantURL={isPreparingTenantURL}
        onSubmit={handleSubmit}
      />
    </AuthLayout>
  );
};
