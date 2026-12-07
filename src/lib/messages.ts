import { useEffect, useState } from 'react';
import { SITE_URL } from './constants';
import { supabase } from './supabase';

/**
 * MENSAGENS PRONTAS
 * Textos que o app monta para a pessoa mandar pelo WhatsApp. O administrador geral muda o texto em
 * Admin › Configurações › Mensagens prontas; se nada foi salvo, vale o texto padrão abaixo.
 * Os {marcadores} são trocados pelos dados de cada pessoa. Links que começam com https:// ficam clicáveis no WhatsApp.
 */
export type TemplateKey = 'convite' | 'boas_vindas' | 'compartilhar_perfil';

export const TEMPLATES: Record<TemplateKey, { title: string; when: string; placeholders: [string, string][]; body: string }> = {
  convite: {
    title: 'Convite para pessoas de confiança',
    when: 'Quando um membro convida alguém (Conta › Convidar pessoas de confiança).',
    placeholders: [
      ['nome_convidado', 'Nome de quem vai receber'],
      ['meu_nome', 'Primeiro nome de quem convida'],
      ['codigo', 'Código do convite (ABCD-2345)'],
      ['link_convite', 'Link que abre o convite com o código'],
      ['link_app', 'Link para baixar o app'],
    ],
    body: [
      'Olá, {nome_convidado}! Aqui é {meu_nome}. 😊',
      '',
      'Quero te apresentar o *Talentos do Pai*, o app onde gente de confiança divulga seus serviços: eletricistas, professores, contadores, confeiteiras e muito mais.',
      '',
      '🔑 Seu código de convite: *{codigo}*',
      '',
      '*Como entrar:*',
      '1️⃣ Baixe o app Talentos do Pai: {link_app}',
      '2️⃣ Entre com o seu celular (chega um código por SMS)',
      '3️⃣ Toque em *Recebi um convite* e cole esta mensagem inteira, ou digite o código',
      '',
      'Se preferir, toque aqui e siga o passo a passo: {link_convite}',
      '',
      'O convite vale por 30 dias e é só para você. Será uma alegria ter você com a gente!',
    ].join('\n'),
  },
  boas_vindas: {
    title: 'Boas-vindas a quem foi aprovado',
    when: 'Quando o administrador aprova uma entrada e toca em "Enviar boas-vindas no WhatsApp".',
    placeholders: [
      ['nome', 'Primeiro nome da pessoa'],
      ['link_video', 'Vídeo de como usar o app (Admin › Configurações)'],
      ['link_app', 'Link do app'],
    ],
    body: [
      'Bem-vindo(a) ao *Talentos do Pai*, {nome}! 🎉',
      '',
      'Seu cadastro foi aprovado. Agora você já pode buscar profissionais de confiança e, se quiser, publicar o seu talento em *Meu perfil*.',
      '',
      '▶️ Veja neste vídeo como aproveitar o app: {link_video}',
      '',
      '“Cada um exerça o dom que recebeu para servir aos outros.” 1 Pedro 4:10',
    ].join('\n'),
  },
  compartilhar_perfil: {
    title: 'Compartilhar meu perfil',
    when: 'Quando o profissional divulga o próprio perfil (Meu perfil › Compartilhar).',
    placeholders: [
      ['nome', 'Nome no perfil'],
      ['profissao', 'Profissão'],
      ['link_app', 'Link para baixar o app'],
    ],
    body: [
      'Olá! Sou {nome}, {profissao}.',
      'Meu trabalho está no *Talentos do Pai*, o app que conecta talentos de confiança.',
      '',
      'Lá você vê meus serviços, fotos e avaliações: {link_app}',
    ].join('\n'),
  },
};

/** Troca os {marcadores}; se um dado faltar, arruma a pontuação ("Olá, !" vira "Olá!"). */
export function fillTemplate(body: string, vars: Record<string, string | null | undefined>) {
  return body
    // linha cujos dados ficaram todos vazios (ex.: vídeo ainda não cadastrado) some da mensagem
    .split('\n')
    .filter((line) => {
      const keys = line.match(/\{(\w+)\}/g);
      return !keys || keys.some((m) => !!vars[m.slice(1, -1)]?.trim());
    })
    .join('\n')
    .replace(/\{(\w+)\}/g, (_, k: string) => vars[k]?.trim() ?? '')
    .replace(/,\s*([!?.])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +\n/g, '\n')
    .trim();
}

export const inviteLinkHttps = (code: string) => `${SITE_URL}/convite/?c=${encodeURIComponent(code)}`;
export const appLinkHttps = () => `${SITE_URL}/`;

/** Textos salvos pelo administrador geral (ou os padrões). */
export function useTemplates() {
  const [saved, setSaved] = useState<Partial<Record<TemplateKey, string>>>({});
  useEffect(() => {
    let alive = true;
    supabase
      .from('message_templates')
      .select('key, body')
      .then(({ data }) => {
        if (alive) setSaved(Object.fromEntries(((data as { key: TemplateKey; body: string }[]) ?? []).map((t) => [t.key, t.body])));
      });
    return () => {
      alive = false;
    };
  }, []);
  return (key: TemplateKey) => saved[key] ?? TEMPLATES[key].body;
}

export const firstName = (full?: string | null) =>
  (full ?? '').split(' ').find((w) => w && !/^(pr|pra|dr|dra|ev|pb|presb|dc|diac)\.?$/i.test(w)) ?? '';
