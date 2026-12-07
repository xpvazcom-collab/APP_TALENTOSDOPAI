// Baixa todas as fotos e banners do armazenamento do Supabase (bucket "profiles") para uma pasta.
// Uso: SUPABASE_URL=... SUPABASE_SERVICE_KEY=... node scripts/backup-fotos.mjs pasta-destino
import { createClient } from '@supabase/supabase-js';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const [, , dest = 'backup/fotos'] = process.argv;
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
const BUCKET = 'profiles';

async function listAll(prefix = '') {
  const files = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { limit: 1000, offset });
    if (error) throw error;
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id) files.push(path); // arquivo
      else files.push(...(await listAll(path))); // pasta
    }
    if (data.length < 1000) break;
  }
  return files;
}

const files = await listAll();
let ok = 0;
for (const path of files) {
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error) {
    console.error('falhou:', path, error.message);
    continue;
  }
  const out = join(dest, path);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, Buffer.from(await data.arrayBuffer()));
  ok++;
}
console.log(`${ok} de ${files.length} arquivos copiados para ${dest}`);
