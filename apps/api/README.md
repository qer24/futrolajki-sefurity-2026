# API configuration

The API reads `apps/api/.env` when started with the package scripts.

Set `DISABLED_MODULES=counters,interventions` to disable optional modules. The
value is a comma-separated list; when unset or empty, all optional modules
remain enabled.
Use `DISABLED_MODULES=interventions` to disable only the intervention notes
module.
This replaces the former `COUNTERS_ENABLED` setting.
The API rejects unknown module IDs and core modules (`people` and `duty`) with a
clear startup error. Disabling a module skips its database schema initialization and leaves its API
routes unmounted. `/api/modules` returns the disabled module IDs, which the web
UI uses to hide matching navigation entries and redirect direct visits to
disabled module pages.
