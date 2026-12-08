// "Conte o que você precisa": entende uma frase do dia a dia e indica a profissão.
// Ex.: "preciso consertar o chuveiro que queimou em Goiânia" → Eletricista, em Goiânia.
// Roda no próprio aparelho, sem custo e sem enviar a frase para fora.
import { norm, suggest, type Suggestion } from './taxonomy';

// palavras que não ajudam a achar a profissão
const VAZIAS = new Set(
  (
    'de da do das dos e em para pra pro com a o as os um uma uns umas no na nos nas que meu minha meus minhas ' +
    'eu voce ele ela nos preciso precisando precisa quero queria gostaria alguem alguma algum pessoa profissional ' +
    'urgente hoje amanha agora rapido favor por isso esta esse essa aqui la casa minha apartamento lugar coisa coisas ' +
    'fazer faz feito ter tem tenho estou esta ficou ficar tudo muito pouco bom boa melhor perto mim ' +
    'consertar conserto arrumar arrumo resolver resolve ajuda ajudar servico servicos indicacao indica onde acho achar encontrar'
  ).split(' ')
);

// expressões comuns do dia a dia que apontam direto para uma profissão
const EXPRESSOES: [RegExp, string][] = [
  [/\b(limpar|limpeza|faxina)\b.*\b(casa|apartamento|ap|lar)\b|\b(casa|apartamento)\b.*\b(limpar|limpeza|faxina)\b|\bfaxin/, 'Diarista'],
  [/\b(vazamento|vazando|entupi|entupido|cano|torneira|descarga|caixa d.?agua)/, 'Encanador'],
  [/\b(chuveiro|tomada|disjuntor|curto|fiacao|lampada|energia caiu|choque)/, 'Eletricista'],
  [/\b(cachorro|gato|pet|cao|cadela|gatinho)\b.*\b(doente|vacina|consulta|machucado|vomitando)|\bveterinari/, 'Médico-Veterinário'],
  [/\b(dente|dentes|siso|canal|aparelho ortodontico|gengiva)\b/, 'Cirurgião-Dentista'],
  [/\b(trinca|rachadura|reboco|alvenaria|muro|parede caindo|contrapiso)/, 'Pedreiro'],
  [/\b(bolo|doces|docinhos|brigadeiro)\b/, 'Confeiteiro'],
  [/\b(chave|fechadura|trancad)/, 'Chaveiro'],
  [/\b(barata|cupim|rato|dedetiza|praga)/, 'Dedetizador'],
];

export type Interpretacao = { sugestoes: Suggestion[]; cidade: string | null; palavras: string[] };

/** Lê a frase e devolve as profissões mais prováveis (até 4) e a cidade, se ela aparecer entre as cidades conhecidas. */
export function interpretar(frase: string, cidadesConhecidas: string[]): Interpretacao {
  const texto = norm(frase);

  // cidade: a mais longa que aparece na frase (ex.: "aparecida de goiania" antes de "goiania")
  const cidade =
    [...new Set(cidadesConhecidas.filter(Boolean))]
      .sort((a, b) => b.length - a.length)
      .find((cid) => new RegExp(`(^|\\s)${norm(cid).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`).test(texto)) ?? null;
  const semCidade = cidade ? texto.replace(norm(cidade), ' ') : texto;

  const palavras = semCidade.split(/\s+/).filter((p) => p.length >= 3 && !VAZIAS.has(p));
  const placar = new Map<string, { s: Suggestion; pontos: number }>();
  const somar = (lista: Suggestion[], peso: number) =>
    lista.forEach((s, i) => {
      const k = s.category + '|' + s.profession;
      const atual = placar.get(k);
      placar.set(k, { s, pontos: (atual?.pontos ?? 0) + peso - i * 0.1 });
    });

  for (const [re, nome] of EXPRESSOES) if (re.test(texto)) somar(suggest(nome, 1), 8);

  // frase inteira (sem as palavras vazias), pares de palavras e cada palavra sozinha
  if (palavras.length) somar(suggest(palavras.join(' '), 6), 5);
  for (let i = 0; i < palavras.length - 1; i++) somar(suggest(`${palavras[i]} ${palavras[i + 1]}`, 4), 3);
  for (const p of palavras) if (p.length >= 4) somar(suggest(p, 4), 1);
  // verbos e plurais: "limpar" → "limp" (limpeza), "pintar" → "pint" (pintor)
  const raizes = palavras.filter((p) => p.length >= 6).map((p) => p.slice(0, Math.max(4, p.length - 3)));
  for (const r of raizes) somar(suggest(r, 4), 1);

  // só vale se alguma palavra da profissão (ou do sinônimo que casou) começar com uma palavra da frase
  const termos = [...palavras, ...raizes, ...EXPRESSOES.filter(([re]) => re.test(texto)).map(([, nome]) => norm(nome).split(' ')[0])];
  const casaDeVerdade = (s: Suggestion) =>
    norm(`${s.profession} ${s.via ?? ''}`)
      .split(/[\s-]+/)
      .some((w) => termos.some((t) => w.startsWith(t) || (w.length >= 4 && t.startsWith(w))));
  const lista = [...placar.values()].filter((x) => casaDeVerdade(x.s)).sort((a, b) => b.pontos - a.pontos);
  const topo = lista[0]?.pontos ?? 0;
  const sugestoes = lista
    .filter((x) => x.pontos >= topo * 0.4)
    .slice(0, 4)
    .map((x) => x.s);
  return { sugestoes, cidade, palavras };
}
