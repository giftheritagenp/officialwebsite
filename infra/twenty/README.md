# Standalone Twenty CRM (v2.74.0)

This is an adapted copy of [Twenty's official Docker Compose](https://github.com/twentyhq/twenty/blob/twenty/v2.74.0/packages/twenty-docker/docker-compose.yml), **not** a Next.js npm dependency. Its PostgreSQL 16, Redis 8, and local-storage volumes belong only to Twenty; Payload continues to own its SQLite database, storefront, customer identities, orders, and consent. No paid service is provisioned by this manifest.

## Deployment

1. On a Docker-capable host, copy `.env.example` to `.env` here. Replace *every* placeholder with unique secrets. Use a URL-safe password for PostgreSQL (`openssl rand -hex 24`), because this Compose interpolates it into a connection URL; generate the app/encryption secrets independently and retain their exact original values. Store the encryption key and app secret in your secret manager **and** encrypted off-site backup. Set `SERVER_URL` to the actual HTTPS CRM URL. Do not put these values in the Next.js client bundle or in Git. Retain the same keys and volumes across restarts/upgrades.
2. Put the host's reverse proxy in front of loopback port `TWENTY_PORT` (default 3001), with HTTPS, access control/VPN, firewall rules, and no public `/rest`, `/graphql`, or `/metadata` bypass. Never expose PostgreSQL or Redis. Give staff distinct accounts and least-privilege roles; use a separate role-scoped API key for the integration and a short-lived **Data model** key only for schema provisioning.
3. From this directory, run `docker compose --env-file .env config` to review the resolved manifest, then `docker compose --env-file .env up -d`. Check `docker compose ps`, `server`/`worker` logs and the HTTPS login. **Do not** point the Twenty server at Payload's DB. Configure an SMTP driver for Twenty's own account/login email if your chosen authentication flow needs one; Loops handles storefront email separately.
4. Verify the live workspace Core and Metadata REST playground under Twenty's **Settings → Developers → API** before running `npm run crm:provision` from the storefront host. Set the server-only `TWENTY_URL` and `TWENTY_API_KEY` there (see `docs/crm.md`). Never paste keys into the browser or a public route.

The checked-in TAG is a release tag, not `latest`; upgrade only after reviewing the release notes, backing up all volumes, and rehearsing restore. Twenty's server owns migrations; its worker has DB migrations and cron registration disabled. `ENCRYPTION_KEY` loss can make encrypted CRM data unrecoverable.

## Backup / restore drill

- Quiesce writes and stop both the storefront CRM worker and Twenty's worker before a consistent snapshot. Back up **all three** named volumes (`db-data`, `server-local-data`, `redis-data`) together, plus the `.env` secrets using encrypted storage. Store the archive outside the repo and off-host. Database-only backups do not contain local attachments or Redis's durable queue state.
- An additional logical PostgreSQL backup can be created inside the private host: `docker compose exec -T db sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > twenty.dump`. Protect the dump as customer data. This does **not** replace the volume snapshot.
- Restore the matched release, secrets, and all three volumes into a **separate** host first; start Twenty and test login, sample records, attachments, and a no-op API query. Only then resume workers. Never overwrite a live CRM DB with an untested dump.
- Monitor disk space, server/worker health, queue lag, webhook failures, backup freshness, certificate expiry, and 429/5xx responses. Twenty's own HTTP health check is `/healthz`.

This sandbox has no Docker socket/CLI; this Compose is supplied for a Docker-capable deployment, not represented as a locally running service.
