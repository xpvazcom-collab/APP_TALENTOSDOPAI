import { IS_DEMO } from './supabase';

/**
 * Endereço pelo CEP (ViaCEP, serviço público e gratuito: viacep.com.br).
 * Só o CEP ou o nome da rua são enviados; nenhum dado da pessoa.
 */
export type CepAddress = { cep: string; street: string; neighborhood: string; city: string; state: string };

type ViaCep = { cep: string; logradouro: string; bairro: string; localidade: string; uf: string; erro?: boolean | string };

const toAddress = (v: ViaCep): CepAddress => ({ cep: v.cep, street: v.logradouro, neighborhood: v.bairro, city: v.localidade, state: v.uf });

export const onlyDigits = (v: string) => v.replace(/\D/g, '');
export const maskCep = (v: string) => {
  const d = onlyDigits(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

// exemplos para a demonstração funcionar sem internet
const DEMO: CepAddress[] = [
  { cep: '74150-020', street: 'Avenida Portugal', neighborhood: 'Setor Marista', city: 'Goiânia', state: 'GO' },
  { cep: '74175-120', street: 'Rua 1137', neighborhood: 'Setor Marista', city: 'Goiânia', state: 'GO' },
  { cep: '74210-030', street: 'Avenida T-4', neighborhood: 'Setor Bueno', city: 'Goiânia', state: 'GO' },
  { cep: '74810-100', street: 'Avenida Jamel Cecílio', neighborhood: 'Jardim Goiás', city: 'Goiânia', state: 'GO' },
];

/** Consulta com limite de 6 segundos: sem resposta, desiste e mostra o aviso (nunca fica girando para sempre). */
async function get<T>(url: string): Promise<T> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => ctrl?.abort(), 6000);
  try {
    const res = await Promise.race([
      fetch(url, ctrl ? { signal: ctrl.signal } : undefined),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('tempo esgotado')), 6500)),
    ]);
    if (!res.ok) throw new Error('falha');
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Busca o endereço pelo CEP. Devolve null se o CEP não existir. */
export async function addressByCep(cep: string): Promise<CepAddress | null> {
  const d = onlyDigits(cep);
  if (d.length !== 8) return null;
  try {
    const v = await get<ViaCep>(`https://viacep.com.br/ws/${d}/json/`);
    return v.erro ? null : toAddress(v);
  } catch (e) {
    if (IS_DEMO) return DEMO.find((x) => onlyDigits(x.cep) === d) ?? { ...DEMO[0], cep: maskCep(d), street: 'Rua de Exemplo' };
    throw e;
  }
}

/** Busca o CEP pela rua (precisa do estado, da cidade e de pelo menos 3 letras da rua). */
export async function cepsByStreet(state: string, city: string, street: string): Promise<CepAddress[]> {
  if (!state || city.trim().length < 3 || street.trim().length < 3) return [];
  try {
    const list = await get<ViaCep[]>(
      `https://viacep.com.br/ws/${encodeURIComponent(state)}/${encodeURIComponent(city.trim())}/${encodeURIComponent(street.trim())}/json/`
    );
    return Array.isArray(list) ? list.slice(0, 30).map(toAddress) : [];
  } catch (e) {
    if (IS_DEMO) {
      const q = street.trim().toLowerCase();
      return DEMO.filter((x) => x.street.toLowerCase().includes(q) || q.includes('rua') || q.includes('av'));
    }
    throw e;
  }
}

/** "Avenida Portugal, 1148 – Sala 2501 – Setor Marista, Goiânia-GO, CEP 74150-020" */
export function formatAddress(a: { street?: string | null; address_number?: string | null; complement?: string | null; neighborhood?: string | null; city?: string | null; state?: string | null; cep?: string | null }) {
  const line1 = [a.street, a.address_number].filter(Boolean).join(', ');
  const parts = [line1, a.complement, a.neighborhood].filter((x) => !!x && String(x).trim());
  const cityUf = [a.city, a.state].filter(Boolean).join('-');
  return [parts.join(' – '), cityUf, a.cep ? `CEP ${a.cep}` : ''].filter(Boolean).join(', ');
}
