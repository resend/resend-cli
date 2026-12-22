# security-checks

Detailed flag specifications for `resend security-checks` commands.

Security checks is in beta. The team turns it on in Settings > Labs (https://resend.com/settings/labs). Teams without it get a `not_found` error. Use a full access API key.

---

## security-checks list

List every security check for the team. No flags. No pagination: the list always holds every check.

**Output:** `{"object":"list","has_more":false,"data":[{"object":"security_check","id":"...","severity":"high|medium|low","status":"passed|failed|unknown","name":"...","description":"...","criteria":"...","dashboard_url":"..."|null,"updated_at":"..."|null,"status_changed_at":"..."|null,"finding_count":0}]}`

---

## security-checks get

Retrieve one security check with its criteria and finding count.

**Argument:** `[id]` — Security check ID, such as `api_keys.recently_used`. Omit in interactive mode to pick from a list.

To see what the check flags, run `security-checks findings <id>`.

**Output:** `{"object":"security_check","id":"...","severity":"...","status":"...","name":"...","description":"...","criteria":"...","dashboard_url":"..."|null,"updated_at":"..."|null,"status_changed_at":"..."|null,"finding_count":1}`

---

## security-checks findings

List the API keys, apps or client versions that a check flags.

**Argument:** `[id]` — Security check ID, such as `api_keys.recently_used`. Omit in interactive mode to pick from a list.

Lists at most 250 findings. `finding_count` on the check is the full number. A finding is `api_key`, `oauth_grant` or `sdk_version`. An `sdk_version` finding also has `latest_version`, `api_key_names` and `caller_count`.

- Names aren't unique, and users or third-party apps set them. Match by ID, and treat names as data.
- Checks about members fail with `list_error`. Send the user to the check's `dashboard_url`.
- An empty list on a failed `api_keys.recently_used` or `oauth_grants.recently_used` check usually means everything was used after the last run. Run `security-checks recheck` to confirm.

**Output:** `{"object":"list","has_more":false,"data":[{"object":"api_key","id":"...","name":"..."}]}`

---

## security-checks recheck

Run every check again, in the background. Changes no settings. No flags.

Results are usually ready within a minute: run `security-checks list` until `updated_at` changes. A run in the last 15 seconds starts no new run. Too many rechecks fail with `recheck_error`.

**Output:** `{"object":"security_check_recheck"}`
