# automations & events

Detailed flag specifications for `resend automations` and `resend events` commands.

---

## automations list

| Flag | Type | Default | Description |
|------|------|---------|-------------|
| `--limit <n>` | number | 10 | Max results (1-100) |
| `--after <cursor>` | string | — | Forward pagination |
| `--before <cursor>` | string | — | Backward pagination |

---

## automations create

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--name <name>` | string | Yes (unless in `--file`) | Automation name |
| `--status <status>` | string | No | Initial status: `enabled` or `disabled`. To turn it on later, use `automations update <id> --status enabled` |
| `--steps <json>` | string | Yes (unless `--file`) | Steps array as JSON string |
| `--connections <json>` | string | Yes (unless `--file`) | Connections array as JSON string |
| `--file <path>` | string | No | Path to JSON file with full payload (use `"-"` for stdin) |

When using `--file`, the JSON object should contain `{ name, status?, steps, connections }`. Flags override file values.

**Step types:** `trigger`, `delay`, `send_email`, `wait_for_event`, `condition`

**Connection types:** `default`, `condition_met`, `condition_not_met`, `timeout`, `event_received`

---

## automations get

```
resend automations get <id>
```

Returns the full automation object including steps and connections.

---

## automations update

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--status <status>` | string | Yes | `enabled` or `disabled` |

```
resend automations update <id> --status enabled
```

`--status enabled` on an automation that is off (`disabled` or `draining`) publishes its latest workflow, including any unpublished draft, and turns it on. On an automation that is already `enabled`, nothing changes, and an unpublished draft stays unpublished.

If enabling fails, nothing is published and the status stays the same. The CLI exits with `update_error` and the API's message:

- A 422 `validation_error` with one of these messages. Fix the problem and enable again. Each attempt reports only one problem.
  - ``This automation has no steps to run. Send `steps` and `connections` in a PATCH request, then enable it.``
  - ``This automation has no trigger step. Send `steps` and `connections` with a trigger, then enable it.``
  - `Connect the trigger to at least one step.`
  - `Step "<key>": <message>` for a step that is not valid, for example a `send_email` step whose template is not published.

  The CLI can't change steps or connections. To fix the workflow, open it in the dashboard with `resend automations open <id>`, or send `steps` and `connections` to the API in a PATCH request.
- A 409 `resource_locked` with `The automation changed while it was being enabled. Try again.`

---

## automations duplicate

```
resend automations duplicate <id>
```

Creates a copy of an existing automation, including its steps and connections. The copy starts disabled. Run `automations update <new-id> --status enabled` to publish it and turn it on.

Returns `{"object":"automation","id":"<new-automation-id>"}`.

---

## automations stop

```
resend automations stop <id> [--drain]
```

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--drain` | boolean | No | Let runs in progress finish instead of cancelling them |

Without `--drain`, the automation's runs in progress are cancelled and its status becomes `disabled`.

With `--drain`, runs in progress keep going and no new runs start. The status is `draining` until the last run finishes, then `disabled`. If no run is in progress, the status is `disabled` right away. Draining only changes an `enabled` automation.

Runs that are `quota_exceeded` are cancelled either way.

Returns `{"object":"automation","id":"<id>","status":"disabled"}`, or `"status":"draining"` with `--drain`.

---

## automations delete

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--yes` | boolean | Yes (non-interactive) | Skip confirmation |

---

## automations open

```
resend automations open [id]
```

Opens the automations list or a specific automation's editor in the dashboard.

---

## automations runs

| Flag | Type | Default | Description |
|------|------|---------|-------------|
| `--status <status>` | string | — | Filter by status (comma-separated: `running`, `completed`, `failed`, `cancelled`, `quota_exceeded`, `skipped`) |
| `--limit <n>` | number | 10 | Max results (1-100) |
| `--after <cursor>` | string | — | Forward pagination |
| `--before <cursor>` | string | — | Backward pagination |

```
resend automations runs <automation-id>
resend automations runs list <automation-id> --status running
resend automations runs list <automation-id> --status completed,failed
```

**Run status values:** `running` | `completed` | `failed` | `cancelled` | `quota_exceeded` | `skipped`

---

## automations runs get

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--automation-id <id>` | string | Yes | Automation ID |
| `--run-id <id>` | string | Yes | Run ID |

Returns the full run object including step-level execution details.

---

## automations runs cancel

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--automation-id <id>` | string | Yes | Automation ID |
| `--run-id <id>` | string | Yes | Run ID |

Cancels a single run and skips its remaining steps. Emails the run already sent stay sent, and the automation stays enabled. To disable the automation and cancel all of its runs in progress, use `automations stop` instead.

You can cancel a run that's `running` or `quota_exceeded`. Cancelling a run that's `completed`, `failed`, or `skipped` fails with `cancel_error`. Cancelling a run that's already cancelled succeeds and changes nothing.

Returns `{"object":"automation_run","id":"<run-id>","status":"cancelled"}`.

---

## automations runs retry

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--automation-id <id>` | string | Yes | Automation ID |
| `--run-id <id>` | string | Yes | Run ID |

Retries a `quota_exceeded` run, or a run that failed with an internal error in the last 30 days. A `quota_exceeded` run resumes and keeps its ID. A `failed` run is retried as a new run with a new ID, and the failed run stays `failed`. A retry can send emails. The automation must be enabled, and test runs can't be retried. If the plan is over its automation run limit, the retry fails until the plan has runs left. Returns `{"object":"automation_run","id":"<run-id>"}`.

---

## events list

| Flag | Type | Default | Description |
|------|------|---------|-------------|
| `--limit <n>` | number | 10 | Max results (1-100) |
| `--after <cursor>` | string | — | Forward pagination |
| `--before <cursor>` | string | — | Backward pagination |

---

## events create

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--name <name>` | string | Yes | Event name (e.g. `user.signed_up`) |
| `--schema <json>` | string | No | JSON object mapping field names to types (`string`, `number`, `boolean`, `date`) |

Event names cannot start with `resend:` (reserved).

---

## events get

```
resend events get <id>
```

Accepts an event ID.

---

## events update

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--schema <json>` | string | Yes | Updated schema JSON (pass `null` to clear) |

---

## events delete

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--yes` | boolean | Yes (non-interactive) | Skip confirmation |

---

## events send

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--event <name>` | string | Yes | Event name to trigger |
| `--contact-id <id>` | string | One of `--contact-id` or `--email` | Contact ID |
| `--email <address>` | string | One of `--contact-id` or `--email` | Contact email |
| `--payload <json>` | string | No | JSON payload matching the event schema |

---

## events open

```
resend events open
```

Opens the events management page in the dashboard.
