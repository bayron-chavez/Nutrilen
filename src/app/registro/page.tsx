import { isSupabaseConfigured } from '@/lib/entorno';
import { AuthForm } from '@/components/FormularioAutenticacion';
import { SetupRequiredBanner } from '@/components/AvisoConfiguracionRequerida';

export default function RegisterPage() {
  if (!isSupabaseConfigured()) {
    return <SetupRequiredBanner />;
  }

  return <AuthForm mode="register" />;
}
