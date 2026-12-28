-- MallCast upgrade 2025-12 — screen orientation + instant background updates
--
-- Run this ONCE in phpMyAdmin on your existing database (SQL tab).
-- Fresh installs don't need it — the full db/schema.sql already includes it.
-- Nothing else is required: the playlist version is now computed from content,
-- so banner edits / mall setting changes reach the TVs automatically.

ALTER TABLE `Device` ADD COLUMN `orientation` VARCHAR(191) NOT NULL DEFAULT 'auto';
