// Função do servidor (Supabase Edge Function): manda a notificação de um aviso para o celular de quem recebe.
// Publicar: npx supabase functions deploy enviar-aviso
// O app chama depois de criar o aviso com send_announcement. Só quem enviou o aviso consegue disparar.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { id } = await req.json();
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    // quem está chamando?
    const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    const { data: who } = await admin.auth.getUser(jwt);
    if (!who?.user) return new Response('não autenticado', { status: 401, headers: cors });

    const { data: a } = await admin.from('announcements').select('*').eq('id', id).maybeSingle();
    if (!a || a.sender_id !== who.user.id) return new Response('sem permissão', { status: 403, headers: cors });

    const { data: ids } = await admin.rpc('announcement_recipients', {
      p_church: a.church_id,
      p_congregation: a.congregation_id,
      p_audience: a.audience,
      p_category: a.category,
    });
    const recipients = ((ids as string[]) ?? []).filter((u) => u !== a.sender_id);
    if (!recipients.length) return Response.json({ sent: 0 }, { headers: cors });

    const { data: tokens } = await admin.from('push_tokens').select('token').in('user_id', recipients);
    const list = (tokens ?? []).map((t) => t.token as string);

    // a Expo aceita até 100 notificações por chamada
    let sent = 0;
    for (let i = 0; i < list.length; i += 100) {
      const batch = list.slice(i, i + 100).map((to) => ({
        to,
        title: a.title,
        body: a.body.length > 180 ? a.body.slice(0, 177) + '…' : a.body,
        sound: 'default',
        data: { type: 'aviso', id: a.id },
      }));
      const r = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(batch),
      });
      const out = await r.json().catch(() => null);
      // aparelho que desinstalou o app: apaga o endereço para não tentar de novo
      const dead = (out?.data ?? [])
        .map((t: { status: string; details?: { error?: string } }, k: number) => (t.details?.error === 'DeviceNotRegistered' ? batch[k].to : null))
        .filter(Boolean);
      if (dead.length) await admin.from('push_tokens').delete().in('token', dead);
      sent += batch.length - dead.length;
    }
    return Response.json({ sent }, { headers: cors });
  } catch (e) {
    return new Response(String(e), { status: 500, headers: cors });
  }
});
