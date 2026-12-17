-- Reversão da 0041 (proteção de sessão no banco).
-- Volta ao comportamento anterior: o token de acesso vale até expirar, mesmo com a sessão encerrada.
-- O app continua funcionando (ele também confere o tempo máximo e a inatividade por conta própria).

alter role authenticator reset pgrst.db_pre_request;
notify pgrst, 'reload config';

drop function if exists public.check_session();
