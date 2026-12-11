-- Seed NÃO-DESTRUTIVO das empresas do Grupo Arqueo como projetos.
-- Idempotente: pode rodar quantas vezes quiser. Nunca apaga dados.
-- O `code` é único; se a empresa já existir, apenas atualiza o nome e reativa.
--
-- Rodar na VPS (ajuste usuário/banco):
--   mysql -u SEU_USUARIO -p NOME_DO_BANCO < drizzle/seed_projects.sql
--
-- Para adicionar mais empresas, copie uma linha e troque nome/código.

INSERT INTO `projects` (`name`, `code`, `active`) VALUES
  ('Arqueoproject',               'ARQUEOPROJECT', true),
  ('Arqueogis Geoprocessamento',  'ARQUEOGIS-GEO', true),
  ('Arqueogis Preventiva',        'ARQUEOGIS-PREV', true),
  ('ArqueoOcean',                 'ARQUEOOCEAN',   true)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `active` = true;
