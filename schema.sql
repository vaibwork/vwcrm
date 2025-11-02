-- SQL schema for VAIBWORK CRM on Hostinger
--
-- This script creates all tables required by the PHP backend
-- (`api.php`). Each table stores an `id` column as the primary key
-- and a `data` column containing JSON text for the record. Using
-- JSON allows us to store arbitrary fields without schema
-- migrations when the front‑end evolves.
--
-- To use: create a new MySQL database (e.g. `vaibwork_db`) in
-- Hostinger's hPanel. Then import this file via phpMyAdmin or
-- another tool. After running, you will have empty tables ready
-- for use by the app. Optionally you may insert initial rows
-- (for example, a singleton row in `settings` to store counters).

-- Drop tables if they already exist
DROP TABLE IF EXISTS services;
DROP TABLE IF EXISTS vendors;
DROP TABLE IF EXISTS clients;
DROP TABLE IF EXISTS meetings;
DROP TABLE IF EXISTS company_profile;
DROP TABLE IF EXISTS quotations;
DROP TABLE IF EXISTS invoices;
DROP TABLE IF EXISTS expenses;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS sales;
DROP TABLE IF EXISTS lenders;
DROP TABLE IF EXISTS settings;

-- Create a generic table definition. Each table has:
--  - id: a varchar primary key for the record identifier
--  - data: longtext storing JSON representation of the record

CREATE TABLE services (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE vendors (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE clients (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE meetings (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE company_profile (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE quotations (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE invoices (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE expenses (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE payments (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE sales (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE lenders (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE settings (
  id VARCHAR(255) NOT NULL PRIMARY KEY,
  data LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Optionally, insert a singleton row into `settings` to initialise
-- counters and API keys. Uncomment and adjust values if desired.
-- INSERT INTO settings (id, data) VALUES ('singleton', '{"quoteCounter": 1, "invoiceCounter": 1, "gstApiKey": ""}');