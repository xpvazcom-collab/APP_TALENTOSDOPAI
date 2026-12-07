/**
 * PIX (código "copia e cola" no padrão do Banco Central, BR Code estático).
 * Chave: CNPJ 53.675.210/0001-46. Confira o NOME e a CIDADE abaixo: devem ser os do titular da conta.
 */
export const PIX_KEY = '53675210000146';
export const PIX_KEY_LABEL = '53.675.210/0001-46 (CNPJ)';
export const PIX_NAME = 'XPVAZ TECH HUB'; // até 25 letras, sem acento
export const PIX_CITY = 'GOIANIA'; // até 15 letras, sem acento

const field = (id: string, value: string) => `${id}${String(value.length).padStart(2, '0')}${value}`;
const clean = (s: string, max: number) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().slice(0, max);

/** CRC16-CCITT (polinômio 0x1021, início 0xFFFF), exigido no fim do código Pix. */
function crc16(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Código Pix copia e cola com o valor já preenchido (ou sem valor, se amount for 0). */
export function pixCopyPaste(amount: number, message = 'Semeie Talentos do Pai') {
  const account = field('00', 'br.gov.bcb.pix') + field('01', PIX_KEY) + field('02', clean(message, 40));
  let p =
    field('00', '01') +
    field('26', account) +
    field('52', '0000') +
    field('53', '986') +
    (amount > 0 ? field('54', amount.toFixed(2)) : '') +
    field('58', 'BR') +
    field('59', clean(PIX_NAME, 25)) +
    field('60', clean(PIX_CITY, 15)) +
    field('62', field('05', '***'));
  p += '6304';
  return p + crc16(p);
}
