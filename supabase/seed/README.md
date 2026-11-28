# Seeds (optional, never part of the numbered migrations)
- `evo_config.sql`, `evo_admin.sql`, `evo_menu.sql`: the EVO Café deployment (first client). Run after migrations 001..036 on the EVO project only.
- A new client does not use these. `npm run new-client -- clients/<name>.json` writes that client's own setup SQL and env file (see docs/NEW-CLIENT.md).
