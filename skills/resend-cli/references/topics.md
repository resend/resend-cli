# topics

Detailed flag specifications for `resend topics` commands.

---

## topics list

Lists all topics. No pagination flags.

---

## topics create

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--name <name>` | string | Yes (non-interactive) | Topic name |
| `--description <desc>` | string | No | Description |
| `--default-subscription <mode>` | string | No | `opt_in` (default) \| `opt_out` |
| `--visibility <mode>` | string | No | Who can see the topic on the unsubscribe page: `public` (all contacts) \| `private` (only contacts opted in to it). The API defaults to `private` |

---

## topics get

**Argument:** `<id>` — Topic UUID

---

## topics update

**Argument:** `<id>` — Topic UUID

| Flag | Type | Description |
|------|------|-------------|
| `--name <name>` | string | New name |
| `--description <desc>` | string | New description. Pass `""` to clear it |
| `--visibility <mode>` | string | Who can see the topic on the unsubscribe page: `public` (all contacts) \| `private` (only contacts opted in to it). Unchanged when omitted |

At least one of `--name`, `--description`, or `--visibility` is required — otherwise the CLI errors with `no_changes`. An empty `--description` is sent as-is and clears the description shown to contacts.

`default_subscription` cannot be changed after creation.

---

## topics delete

**Argument:** `<id>` — Topic UUID

| Flag | Type | Required | Description |
|------|------|----------|-------------|
| `--yes` | boolean | Yes (non-interactive) | Skip confirmation |
