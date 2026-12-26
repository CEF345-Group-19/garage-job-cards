# GARCARD backend skeleton

This folder contains the separate Express API skeleton and the first MySQL schema migrations for GARCARD. The existing backend folder at the repository root is not modified by these files.

## Requirements

- Node.js 20 or newer
- MySQL 8.0 or newer

## Configure

From this folder, copy .env.example to .env and set the database credentials. Create the database first, for example:

    CREATE DATABASE garcard_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

The database account needs permission to create tables and indexes in that database.

## Install and run migrations

    npm install
    npm run db:migrate
    npm run dev

The migration runner applies numbered SQL files in src/db/migrations and records completed files in schema_migrations. MySQL DDL statements are not wrapped in a transaction. Do not edit an already applied migration; add a new numbered migration for later schema changes.

## Initial schema notes

Tenant-owned tables carry garage_id. Composite foreign keys keep branches, customers, vehicles, and users tied to the same garage. The API must still scope every query by the authenticated user's garage and enforce role permissions.

Money columns use whole XAF amounts. VAT settings are stored on each garage. Part and labour entries are line records; there is no stock inventory in this MVP schema.

Stable public UUIDs and sync_mutations.client_mutation_id support idempotent synchronization. The server-side table records received mutations; the offline queue itself remains on the staff device.
