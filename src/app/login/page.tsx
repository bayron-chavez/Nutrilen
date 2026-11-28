import { isSupabaseConfigured } from '@/lib/env';
import { AuthForm } from '@/components/AuthForm';
import { SetupRequiredBanner } from '@/components/SetupRequiredBanner';

export default function LoginPage() {
  if (!isSupabaseConfigured()) {
    return <SetupRequiredBanner />;
  }

  return <AuthForm mode="login" />;
}
