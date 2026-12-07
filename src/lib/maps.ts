/**
 * Link para o Google Maps: usa o link colado pela pessoa (ex.: https://maps.app.goo.gl/...)
 * ou, se não houver, busca pelo endereço. Abre no app do Google Maps quando instalado.
 */
export function mapsUrl(link?: string | null, address?: string | null) {
  if (link && /^https?:\/\//i.test(link.trim())) return link.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address ?? '')}`;
}

/** Aceita só links do Google Maps (evita links estranhos no perfil). */
export function isMapsLink(v: string) {
  return /^(https?:\/\/)?(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)/i.test(v.trim());
}
