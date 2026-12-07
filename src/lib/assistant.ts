import AsyncStorage from '@react-native-async-storage/async-storage';
import { IS_DEMO, supabase } from './supabase';

/**
 * ASSISTENTE VIRTUAL (24 horas) do Fale conosco.
 * No app instalado, a conversa vai para a função "atendente" do servidor, que usa o Claude (Anthropic).
 * Sem a função configurada (ou na demonstração), responde pelas perguntas frequentes abaixo.
 * O assistente só orienta: não aprova, não exclui e não decide nada. Casos sérios vão para a equipe.
 */
export type ChatMsg = { role: 'user' | 'assistant'; content: string };

const CONSENT_KEY = 'talentos-assistente-consentimento-v1';

export async function hasAssistantConsent() {
  try {
    return (await AsyncStorage.getItem(CONSENT_KEY)) === 'sim';
  } catch {
    return false;
  }
}
export async function giveAssistantConsent() {
  try {
    await AsyncStorage.setItem(CONSENT_KEY, 'sim');
  } catch {
    // sem armazenamento: o consentimento vale só nesta conversa
  }
}

const FAQ: { keys: string[]; answer: string }[] = [
  {
    keys: ['publicar', 'perfil', 'cadastrar meu', 'divulgar', 'anunciar'],
    answer: 'Para divulgar o seu trabalho, abra a aba Meu perfil, preencha os 3 passos (quem você é, o que faz e contatos) e toque em Enviar para análise. O administrador revisa e publica, normalmente em até 2 dias.',
  },
  {
    keys: ['aprova', 'demora', 'aguardando', 'esperando', 'liberar minha'],
    answer: 'Toda entrada e todo perfil passam pela aprovação do administrador, para manter a comunidade segura. Costuma levar até 2 dias. Se passar disso, toque em "Enviar para a equipe" que avisamos o administrador.',
  },
  {
    keys: ['excluir', 'apagar', 'deletar', 'sair do app', 'cancelar conta'],
    answer: 'Para excluir a conta, vá em Conta › Pedir exclusão da conta. O administrador apaga o seu cadastro, perfil, fotos e avaliações em até 15 dias. Se quiser tirar só o perfil profissional, use Meu perfil › Pedir para retirar meu perfil.',
  },
  {
    keys: ['foto', 'imagem', 'banner'],
    answer: 'Para trocar a foto ou os banners, abra Meu perfil › Editar perfil. Toda imagem passa por uma análise automática de segurança e só aparece para os outros depois de liberada.',
  },
  {
    keys: ['convidar', 'convite', 'indicar', 'amigo'],
    answer: 'Para indicar alguém de confiança, vá em Conta › Convidar pessoas de confiança. O app cria um código que vale para uma pessoa, por 30 dias, e você manda pelo WhatsApp.',
  },
  {
    keys: ['denunciar', 'golpe', 'falso', 'ofensivo', 'bloquear'],
    answer: 'No perfil do profissional, role até o fim e toque em Denunciar ou Bloquear. O administrador analisa as denúncias. Se for algo grave, toque também em "Enviar para a equipe".',
  },
  {
    keys: ['desconto'],
    answer: 'Alguns profissionais oferecem desconto para quem vem do Talentos do Pai; eles aparecem com o selo dourado "% OFF". Na busca, use Filtros › Desconto. O desconto é uma oferta do próprio profissional.',
  },
  {
    keys: ['pix', 'contribuir', 'contribuição', 'doação', 'doar', 'semeie', 'oferta'],
    answer: 'O Talentos do Pai é gratuito. Se quiser ajudar a manter o app, toque na aba Semeie. A contribuição é voluntária e não dá nenhuma vantagem dentro do app.',
  },
  {
    keys: ['pagar', 'pago', 'cobrar', 'cobrança', 'preço', 'grátis', 'gratuito', 'assinatura'],
    answer: 'Hoje o app é gratuito para todos. Se um dia houver cobrança para quem publica perfil, avisaremos com pelo menos 30 dias de antecedência, e quem não quiser pode sair sem custo.',
  },
  {
    keys: ['dados', 'privacidade', 'segurança', 'lgpd', 'quem vê', 'celular'],
    answer: 'Seus dados ficam protegidos com criptografia e só usuários aprovados veem os perfis. Não vendemos dados. Veja Conta › Segurança e privacidade e a Política de Privacidade.',
  },
  {
    keys: ['avaliar', 'avaliação', 'estrela', 'nota'],
    answer: 'Para avaliar um profissional, abra o perfil dele e toque nas estrelas de atendimento e de qualidade. Avalie só serviços que você contratou de fato.',
  },
  {
    keys: ['sms', 'código não chega', 'codigo nao chega', 'login', 'entrar'],
    answer: 'O código de acesso chega por SMS em até 1 minuto. Confira o número com DDD e se o celular tem sinal. Se não chegar, toque em Reenviar depois de 60 segundos.',
  },
  {
    keys: ['contratar', 'negociar', 'problema com', 'serviço ruim', 'não pagou', 'reclamação'],
    answer: 'O app apenas divulga contatos: a negociação é direta entre você e o profissional. Em caso de problema, tente conversar; se não resolver, procure o Procon ou o consumidor.gov.br. Você também pode denunciar o perfil e enviar o caso para a equipe.',
  },
];

const GREETING =
  'Olá! Sou o assistente do Talentos do Pai e atendo 24 horas. Posso tirar dúvidas sobre o app. Se o assunto for sério, como uma denúncia ou um problema com um profissional, eu passo para a equipe.';
export const ASSISTANT_GREETING = GREETING;

function faqAnswer(text: string) {
  const t = text.toLowerCase();
  const hit = FAQ.find((f) => f.keys.some((k) => t.includes(k)));
  return (
    hit?.answer ??
    'Não tenho certeza da resposta. Toque em "Enviar para a equipe" e o administrador responde por aqui, em Conta › Fale conosco.'
  );
}

/** Palavras que indicam um caso para a equipe (aparece o destaque do botão "Enviar para a equipe"). */
export const needsHuman = (text: string) => /golpe|ameaça|assédio|fraude|roub|polícia|advogad|processo|denúnc|urgente|excluir minha conta/i.test(text);

export async function askAssistant(history: ChatMsg[]): Promise<string> {
  const last = history[history.length - 1]?.content ?? '';
  if (IS_DEMO) return faqAnswer(last);
  try {
    const fn = (supabase as unknown as { functions?: { invoke: (n: string, o: object) => Promise<{ data: { reply?: string } | null; error: unknown }> } }).functions;
    if (!fn) return faqAnswer(last);
    const { data, error } = await fn.invoke('atendente', { body: { messages: history.slice(-12) } });
    if (error || !data?.reply) return faqAnswer(last);
    return data.reply;
  } catch {
    return faqAnswer(last);
  }
}
