import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/servidor';

const addWaterSchema = z.object({
  loggedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amountMl: z.number().int().min(1).max(5000),
});

const deleteWaterSchema = z.object({
  id: z.number().int().positive(),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'No autenticado.' }, { status: 401 });
    }

    const body: unknown = await request.json();
    const parsed = addWaterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Datos de hidratación inválidos.' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('registros_agua')
      .insert({
        user_id: user.id,
        logged_date: parsed.data.loggedDate,
        amount_ml: parsed.data.amountMl,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ log: data });
  } catch {
    return NextResponse.json(
      { error: 'No se pudo registrar el agua.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'No autenticado.' }, { status: 401 });
    }

    const body: unknown = await request.json();
    const parsed = deleteWaterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'ID inválido.' }, { status: 400 });
    }

    const { error } = await supabase
      .from('registros_agua')
      .delete()
      .eq('id', parsed.data.id)
      .eq('user_id', user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: 'No se pudo deshacer el registro de agua.' },
      { status: 500 }
    );
  }
}
