*Talentos do Pai · XPVAZ TECH HUB · CNPJ 53.675.210/0001-46 · Versão 2026-12.3 · Minuta pendente de validação profissional.*

# Política de Segurança e Prevenção de Fraudes

## Medidas implementadas e testadas
- Regras de acesso no banco (RLS) em todas as tabelas; funções com `security definer` e `search_path` fixo.
- **Segundo fator obrigatório** para todo administrador (app e painel web); sem ele nenhuma ação de administração vale.
- Celular dos membros mascarado para quem não tem permissão; **WhatsApp, telefone e e-mail dos profissionais** só pela função `professional_contacts`, com limite de 60 perfis por hora (contra raspagem).
- Alerta ao administrador quando alguém abre mais de 120 perfis em 1 hora.
- **Registros de acesso** (IP, data e hora, sessão) por 6 meses, imutáveis, com consulta só pelo administrador geral mediante motivo e preservação legal.
- Histórico imutável das ações dos administradores, das denúncias, dos aceites e dos consentimentos.
- Backup semanal criptografado (AES-256), verificação de código (CodeQL), `npm audit` e Dependabot.

## Orientações ao usuário (Termos 12.7 e 12.8; app Conta › Segurança; site /seguranca)
Cartão: contestar com o banco. Pix: pedir a devolução pelo MED. Comunicar o banco, registrar boletim de ocorrência (Delegacia Virtual de Goiás) e denunciar o perfil. A plataforma não garante a recuperação de valores e nunca pede senha, código ou pagamento para aprovar perfis.

## Pendências
- F: testar a restauração de um backup.
- F: confirmar a retenção dos logs próprios do Supabase no plano contratado.
- D: limites de consulta no nível da API (Supabase) além dos já existentes nas funções.
