*Talentos do Pai · XPVAZ TECH HUB · CNPJ 53.675.210/0001-46 · Versão 2026-12.3 · Minuta pendente de validação profissional.*

# Política de Retenção e Exclusão

| Dado | Prazo | Situação |
| --- | --- | --- |
| Registros de acesso (IP, data, hora) | 6 meses, exclusão automática diária (pg_cron) e na própria gravação | Implementado e testado |
| Visitas e contatos dos perfis | 6 meses, exclusão automática | Implementado |
| Cadastro e perfil | Enquanto a conta existir; exclusão em até 15 dias após o pedido | Implementado (Conta › Pedir exclusão; site /excluir-conta) |
| Aceites e consentimentos | Período necessário à prova da relação (exercício regular de direitos) | Implementado; sem exclusão automática |
| Denúncias, evidências e contestações | Enquanto necessário à apuração e defesa | Implementado; prazo a definir (D) |
| Histórico da administração | Auditoria | Implementado; prazo a definir (D, proposta 24 meses) |
| Conversas com o assistente | Não são gravadas no banco do app; retenção no fornecedor a confirmar (F) | — |
| Convites | Validade de 30 dias | Implementado; limpeza dos vencidos a definir (D) |
| Backups | Ciclo semanal | Ciclo de descarte a documentar (F) |
| Incidentes de segurança | Mínimo de 5 anos (Res. ANPD 15/2024) | Procedimento em `docs/plano-de-incidentes.md` |

**Preservação legal:** `set_access_hold` impede a limpeza dos registros de um usuário enquanto houver ordem ou requisição. **Teste integral da exclusão de conta** (perfil, fotos, banners, favoritos, avaliações, convites, notificações, sessões, fornecedores e backups): pendência F no ambiente real.
