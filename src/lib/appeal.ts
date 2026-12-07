import { router } from 'expo-router';

/**
 * CONTESTAÇÃO (LGPD, art. 20): quem teve um texto ou imagem recusados pelo robô, o perfil oculto ou a conta
 * suspensa pode pedir revisão por um administrador. Abre a tela "Pedir revisão" já preenchida.
 */
export type AppealKind = 'texto_recusado' | 'imagem_recusada' | 'perfil_oculto' | 'conta_suspensa' | 'avaliacao_oculta' | 'outro';

export const APPEAL_TITLE: Record<AppealKind, string> = {
  texto_recusado: 'Texto recusado pelo robô',
  imagem_recusada: 'Imagem recusada',
  perfil_oculto: 'Perfil oculto',
  conta_suspensa: 'Conta suspensa',
  avaliacao_oculta: 'Avaliação oculta',
  outro: 'Outra decisão',
};

export function appeal(kind: AppealKind, opts: { ref?: string | null; content?: string | null } = {}) {
  router.push({ pathname: '/contestar', params: { kind, ref: opts.ref ?? '', content: (opts.content ?? '').slice(0, 1500) } });
}
