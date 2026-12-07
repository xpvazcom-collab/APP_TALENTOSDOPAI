# Backup do Talentos do Pai

## O que é copiado toda semana
Todo domingo às 3h (Brasília), o GitHub copia:
- **Banco de dados**: papéis, estrutura (tabelas, regras de acesso) e todos os dados (igrejas, membros, perfis, avaliações, avisos, mensagens, histórico).
- **Fotos e banners** dos perfis.

O pacote fica guardado por **90 dias** (cerca de 13 backups) em GitHub › seu repositório › Actions › Backup semanal › Artifacts.

## Como ligar (uma vez, ~15 minutos)
1. Crie um repositório **privado** no GitHub e envie a pasta do projeto para ele.
2. No repositório: Settings › Secrets and variables › Actions › New repository secret. Crie:
   - `SUPABASE_DB_URL`: no Supabase, botão **Connect** › **Session pooler** › copie a string e troque `[YOUR-PASSWORD]` pela senha do banco.
   - `SUPABASE_URL`: Project Settings › API › Project URL.
   - `SUPABASE_SERVICE_KEY`: Project Settings › API › `service_role` (secreta: nunca coloque no app nem mande para ninguém).
3. Aba Actions › Backup semanal › **Run workflow** para testar. Em 2 a 5 minutos aparece o arquivo em Artifacts.

## Recomendação
- Quando o app estiver em uso, passe o Supabase para o plano **Pro** (US$ 25/mês): ele faz backup **diário** automático (7 dias) e o projeto não "dorme" por falta de uso, o que acontece no plano grátis.
- Mantenha também o backup semanal do GitHub: é uma cópia fora do Supabase.
- Uma vez por mês, baixe o backup mais recente e guarde no seu Google Drive.

## Como restaurar (em um projeto novo do Supabase)
```bash
tar -xzf talentos-do-pai-backup-AAAA-MM-DD.tar.gz
psql "STRING_DE_CONEXAO_DO_PROJETO_NOVO" -f backup/banco/1-papeis.sql
psql "STRING_DE_CONEXAO_DO_PROJETO_NOVO" -f backup/banco/2-estrutura.sql
psql "STRING_DE_CONEXAO_DO_PROJETO_NOVO" -c "SET session_replication_role = replica" -f backup/banco/3-dados.sql
```
Depois, envie a pasta `backup/fotos` para o bucket `profiles` (Storage › profiles › Upload, mantendo as pastas) e troque no app o endereço e a chave do projeto novo (`.env`).
