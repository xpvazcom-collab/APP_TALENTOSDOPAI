// Função do servidor (Supabase Edge Function): assistente virtual 24h do "Fale conosco", com o Claude (Anthropic).
// Publicar: npx supabase functions deploy atendente
// Segredo: npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...   (crie a chave em console.anthropic.com)
// Só usuários aprovados conversam. Nenhum dado da pessoa (nome, celular) é enviado: só o texto da conversa.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const MODEL = Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-haiku-5-5';
const MAX_PER_DAY = 60; // perguntas por pessoa por dia (controle de custo e de abuso)

const SYSTEM = `Você é o assistente virtual do Talentos do Pai, um aplicativo brasileiro gratuito que conecta pessoas a profissionais de confiança, com valores cristãos. Responda sempre em português do Brasil, de forma curta (até 5 frases), gentil e objetiva.

O que você sabe sobre o app:
- Entrada: a pessoa entra com o celular (código por SMS), diz o nome e aguarda a aprovação do administrador. Também dá para entrar com um convite de um membro.
- Meu perfil: o membro cadastra o perfil profissional em 3 passos (quem sou, o que faço, contatos). O endereço é preenchido pelo CEP. Pode oferecer desconto para quem vem do app (selo "% OFF"). O administrador revisa e publica, em geral em até 2 dias.
- Busca: por profissão, nome ou serviço, com filtros (área, cidade, bairro, atendimento, avaliação, desconto). Contato direto pelo WhatsApp, telefone ou e-mail.
- Avaliações: estrelas de atendimento e de qualidade; só sobre serviço contratado de fato.
- Convites: Conta › Convidar pessoas de confiança; cada código vale para uma pessoa por 30 dias.
- Denunciar e bloquear: no fim do perfil do profissional.
- Exclusão da conta: Conta › Pedir exclusão da conta; atendida em até 15 dias. Retirar só o perfil: Meu perfil › Pedir para retirar meu perfil.
- Semeie: contribuição voluntária para manter o app; não dá vantagem nenhuma. O app é gratuito; se um dia houver cobrança para quem publica perfil, haverá aviso com 30 dias de antecedência.
- Segurança: dados com criptografia, perfis só para usuários aprovados, um robô modera textos e imagens, nada é vendido. Política de Privacidade e Termos ficam em Conta.
- O app apenas divulga contatos: negociação, preço, pagamento e qualidade do serviço são entre o usuário e o profissional. Em conflitos, orientar conversa direta, Procon ou consumidor.gov.br.

Regras:
- Você não aprova, não exclui, não suspende e não muda nada no app. Nunca prometa que fará isso.
- Não peça nem repita dados pessoais (CPF, endereço, cartão, senha). Se a pessoa enviar, diga para não compartilhar.
- Denúncia, golpe, ameaça, assédio, problema sério com um profissional ou pedido que dependa do administrador: oriente a tocar em "Enviar para a equipe".
- Se não souber, diga que não tem certeza e sugira "Enviar para a equipe". Não invente funções.
- Não dê aconselhamento jurídico, médico ou financeiro.
- Assuntos fora do app: responda com gentileza que você só ajuda com o Talentos do Pai.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const key = Deno.env.get('ANTHROPIC_API_KEY');
    if (!key) return Response.json({ reply: null }, { headers: cors });

    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    const { data: who } = await admin.auth.getUser(jwt);
    if (!who?.user) return new Response('não autenticado', { status: 401, headers: cors });
    const { data: me } = await admin.from('members').select('status').eq('user_id', who.user.id).maybeSingle();
    if (me?.status !== 'approved') return new Response('sem permissão', { status: 403, headers: cors });

    // limite diário por pessoa (registro em profile_events não serve aqui; usamos uma contagem simples)
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await admin.from('assistant_usage').select('*', { count: 'exact', head: true }).eq('user_id', who.user.id).gte('created_at', since);
    if ((count ?? 0) >= MAX_PER_DAY) {
      return Response.json({ reply: 'Você já fez muitas perguntas hoje. Para continuar, toque em "Enviar para a equipe".' }, { headers: cors });
    }
    await admin.from('assistant_usage').insert({ user_id: who.user.id });

    const body = await req.json();
    const messages = ((body?.messages ?? []) as { role: string; content: string }[])
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 800) }));
    while (messages.length && messages[0].role !== 'user') messages.shift();
    if (!messages.length) return Response.json({ reply: null }, { headers: cors });

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 400, system: SYSTEM, messages }),
    });
    if (!res.ok) return Response.json({ reply: null }, { headers: cors });
    const out = await res.json();
    const reply = (out?.content ?? []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n').trim();
    return Response.json({ reply: reply || null }, { headers: cors });
  } catch {
    return Response.json({ reply: null }, { headers: cors });
  }
});
