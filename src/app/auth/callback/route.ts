import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/servidor';
import { isSupabaseConfigured } from '@/lib/entorno';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const rawNext = searchParams.get('next') ?? '/perfil';
  const safeNext = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/perfil';

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login`);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback`);
}
