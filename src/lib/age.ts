import { Platform } from 'react-native';
import { IS_DEMO, supabase } from './supabase';

/**
 * VERIFICAÇÃO DE IDADE (ECA Digital, Lei 15.211/2025 e Decreto 12.880/2026).
 * O app é para maiores de 18 anos. Em vez de pedir documento ou selfie, o app pergunta ao sistema do celular:
 * - iPhone (iOS 26+): Declared Age Range, da Apple. A pessoa autoriza compartilhar a faixa de idade.
 * - Android: Play Age Signals, do Google (dados do Brasil desde 17/03/2026).
 * O resultado (adulto, menor ou desconhecido) e a origem vão para o cadastro (record_age_check).
 * Menor de 18 pelo sistema: a entrada é barrada e a conta fica suspensa.
 * Sem resposta do sistema (iPhone antigo, navegador, recusa): vale a declaração, marcada como "não confirmada"
 * para o administrador ver na aprovação.
 */
export type AgeResult = {
  status: 'adult' | 'minor' | 'unknown';
  /** de onde veio: apple:confirmed, apple:selfDeclared, google:TIER_A, declaracao... */
  source: string;
  /** Android: o Google pede que a pessoa confirme a idade na Play Store */
  needsPlayVerification?: boolean;
};

type AgeModule = typeof import('expo-age-range');

async function loadModule(): Promise<AgeModule | null> {
  if (Platform.OS === 'web' || IS_DEMO) return null;
  try {
    // require (e não import dinâmico): mantém tudo num pacote só, também na versão web
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-age-range') as AgeModule;
  } catch {
    return null; // app sem o módulo nativo (Expo Go): segue pela declaração
  }
}

function fromRange(lower: number | null | undefined, upper: number | null | undefined): AgeResult['status'] {
  if (typeof lower === 'number' && lower >= 18) return 'adult';
  if (typeof upper === 'number' && upper < 18) return 'minor';
  return 'unknown';
}

/** Pergunta a faixa de idade ao sistema. Nunca lança erro: na dúvida, devolve "unknown". */
export async function checkAge(): Promise<AgeResult> {
  const mod = await loadModule();
  if (!mod) return { status: 'unknown', source: 'declaracao' };
  try {
    if (Platform.OS === 'android') {
      const access = await mod.requestAgeSignalsAccessAsync();
      if (access === 'VERIFICATION_REQUIRED') return { status: 'unknown', source: 'google:verificacao-pendente', needsPlayVerification: true };
      if (access !== 'SHARED') return { status: 'unknown', source: `google:${String(access ?? 'sem-resposta').toLowerCase()}` };
      const r = await mod.requestAgeRangeAsync({ threshold1: 18 });
      return { status: fromRange(r.lowerBound, r.upperBound), source: `google:${r.ageRangeSource ?? 'sem-nivel'}` };
    }
    // iPhone: antes do iOS 26 o módulo responde "18" sem consultar ninguém; isso NÃO conta como confirmação
    const r = await mod.requestAgeRangeAsync({ threshold1: 18 });
    if (!r.ageRangeDeclaration) return { status: 'unknown', source: 'apple:sem-sinal' };
    return { status: fromRange(r.lowerBound, r.upperBound), source: `apple:${r.ageRangeDeclaration}` };
  } catch {
    return { status: 'unknown', source: `${Platform.OS === 'ios' ? 'apple' : 'google'}:sem-resposta` };
  }
}

/** Grava o resultado no cadastro (depois que a pessoa já tem cadastro). */
export async function recordAge(r: AgeResult) {
  try {
    await supabase.rpc('record_age_check', { p_status: r.status, p_source: r.source });
  } catch {
    // sem conexão: tenta de novo na próxima abertura do app
  }
}

export const AGE_SOURCE_LABEL = (status?: string | null) =>
  status === 'adult' ? 'Maior de 18 confirmado pelo celular' : status === 'minor' ? 'Menor de 18 pelo celular' : 'Idade só declarada (não confirmada pelo celular)';
