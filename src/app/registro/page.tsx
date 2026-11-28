import { isSupabaseConfigured } from '@/lib/env';
import { AuthForm } from '@/components/AuthForm';
import { SetupRequiredBanner } from '@/components/SetupRequiredBanner';

export default function RegisterPage() {
  if (!isSupabaseConfigured()) {
    return <SetupRequiredBanner />;
  }

  return <AuthForm mode="register" />;
}
