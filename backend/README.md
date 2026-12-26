# GARCARD backend skeleton

This folder contains the Express API skeleton and PostgreSQL schema migrations for GARCARD. The separate backend folder at the repository root is not modified by these files.

## Requirements

- Node.js 20 or newer
- PostgreSQL 12 or newer

## Configure

Copy .env.example to .env in this folder. Create a development database and account in PostgreSQL, for example:

    CREATE DATABASE garcard_dev;
    CREATE USER garcard_app WITH PASSWORD 'choose-a-local-password';
    GRANT ALL PRIVILEGES ON DATABASE garcard_dev TO garcard_app;
    GRANT ALL PRIVILEGES ON SCHEMA public TO garcard_app;

Run the schema grant while connected to garcard_dev. Set DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, and DB_NAME in .env. Keep .env private.

## Install and run migrations

    npm install
    npm run db:migrate
    npm run dev

The runner applies numbered SQL files in src/db/migrations and records completed files in schema_migrations. Each migration is run in a PostgreSQL transaction. Do not edit an applied migration; add a new numbered file for later changes.

## Initial schema notes

Tenant-owned tables carry garage_id. Composite foreign keys keep branches, customers, vehicles, and users tied to the same garage. The API must still scope every query by the authenticated user's garage and enforce role permissions.

Money amounts are stored as whole XAF values. VAT settings are stored per garage. Part and labour entries are line records; stock inventory is outside this MVP schema.

Stable public UUIDs and sync_mutations.client_mutation_id support idempotent synchronization; the actual offline queue remains on the staff device.
