// Função do servidor (Supabase Edge Function): avisa a pessoa quando o robô de moderação retém o perfil
// ou recusa uma imagem. Manda E-MAIL (Resend) e notificação no celular (Expo). O aviso também aparece no app.
//
// Publicar:  npx supabase functions deploy avisar-robo --no-verify-jwt
// Chaves:    npx supabase secrets set RESEND_API_KEY=re_...  AVISO_REMETENTE="Talentos do Pai <avisos@seudominio.com.br>"
//            npx supabase secrets set AVISO_SEGREDO=uma-frase-secreta-longa
// Gatilho:   Supabase › Database › Webhooks › Create: tabela robot_notices, evento INSERT, tipo "Supabase Edge
//            Functions", função avisar-robo, cabeçalho  x-aviso-segredo: (o mesmo AVISO_SEGREDO).
// Sem RESEND_API_KEY o e-mail fica como "sem_configuracao" e a pessoa vê o aviso só no app.
import { createClient } from 'npm:@supabase/supabase-js@2';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

Deno.serve(async (req) => {
  if (req.headers.get('x-aviso-segredo') !== Deno.env.get('AVISO_SEGREDO')) return new Response('sem permissão', { status: 403 });
  const body = await req.json().catch(() => null);
  const n = body?.record as { id: number; user_id: string; kind: string; reason: string; email: string | null } | undefined;
  if (!n?.id) return new Response('sem aviso', { status: 400 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const title = n.kind === 'imagem' ? 'Uma imagem sua não foi aceita' : 'Seu perfil precisa de um ajuste';

  // e-mail
  let emailStatus = 'sem_email';
  const key = Deno.env.get('RESEND_API_KEY');
  if (n.email && !key) emailStatus = 'sem_configuracao';
  if (n.email && key) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('AVISO_REMETENTE') ?? 'Talentos do Pai <onboarding@resend.dev>',
        to: [n.email],
        subject: `Talentos do Pai: ${title}`,
        html: `<p>Olá!</p><p>${esc(n.reason)}</p><p>Se achar que houve engano, abra o app e toque em <b>Pedir revisão</b>: um administrador vai analisar.</p><p>Equipe Talentos do Pai<br/>XPVAZ TECH HUB · CNPJ 53.675.210/0001-46</p><p style="font-size:12px;color:#777">Você recebe este e-mail porque cadastrou este endereço no seu perfil do Talentos do Pai.</p>`,
      }),
    });
    emailStatus = r.ok ? 'enviado' : `erro ${r.status}`;
  }

  // notificação no celular
  let pushStatus = 'sem_aparelho';
  const { data: tokens } = await admin.from('push_tokens').select('token').eq('user_id', n.user_id);
  if (tokens?.length) {
    const r = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tokens.map((t) => ({ to: t.token, title, body: n.reason.slice(0, 170), data: { url: '/meu-perfil' } }))),
    });
    pushStatus = r.ok ? 'enviado' : `erro ${r.status}`;
  }

  await admin.from('robot_notices').update({ email_status: emailStatus, push_status: pushStatus }).eq('id', n.id);
  return Response.json({ email: emailStatus, push: pushStatus });
});
