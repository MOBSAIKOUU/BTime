# Security

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="sec-001"></a>
## SEC-001 — Validate and authorize at actual trust boundaries

Severity: MUST

### Rule

Validate untrusted inputs against the operation's real contract and authorize using trusted identity and resource state before applying client-controlled changes. Use safe defaults and appropriate platform primitives for injection-sensitive operations. Never preserve an unsafe convention just for consistency.

### Applicability

When handling untrusted values, crossing authentication/authorization boundaries, or exposing privileged operations.

### Rationale

Predictability and traceability are meaningless if a visible check can be bypassed by attacker-controlled data. This is scoped guidance, not a comprehensive security audit.

### Discouraged Example

```javascript
// Defect: a client can overwrite ownerId before authorization.
const updated = { ...document, ...patch };
if (updated.ownerId !== user.id) throw new Error('Forbidden');
```

### Preferred Example

```javascript
// Intentional correction: check trusted ownership and allow-list edits.
if (document.ownerId !== user.id) throw new Error('Forbidden');
const updated = { ...document, title: patch.title };
// Validate title against the documented contract before persistence.
```

### Exceptions

Validation may be centralized at a verified upstream boundary, and policy may legitimately allow shared access. Verify the actual boundary and policy instead of blindly duplicating checks or inventing ownership rules.

### Verification

Trace which values an attacker controls, test disallowed access and malformed inputs relevant to the change, and confirm checks precede effects. Do not report a full security assessment from this rule alone.

<a id="sec-002"></a>
## SEC-002 — Keep secrets and sensitive data out of unnecessary exposure

Severity: MUST

### Rule

Use the project's approved secret/configuration mechanism and minimize collection, storage, and disclosure of sensitive data. Keep credentials out of source, logs, error messages, and examples; expose only the information needed by the recipient.

### Applicability

When reading credentials, logging requests/errors, storing personal data, or returning diagnostic details.

### Rationale

Modifiability and predictability improve when sensitive data has a deliberate visible boundary instead of accidental copies.

### Discouraged Example

```javascript
// Defect: the token is disclosed to logs.
logger.info({ token, orderId }, 'Submitting order');
```

### Preferred Example

```javascript
// Intentional correction: retain operational context without the secret.
logger.info({ orderId }, 'Submitting order');
```

### Exceptions

Approved diagnostics may need restricted sensitive context with access, retention, and redaction controls. Public identifiers are not automatically secrets; classify data for the actual system.

### Verification

Inspect changed source, outputs, logs, and failure paths for unintended disclosure. Confirm configuration and access controls follow project requirements without printing live secrets.

<a id="sec-003"></a>
## SEC-003 — Evaluate dependency security within the change scope

Severity: SHOULD

### Rule

For a dependency added or materially changed by the task, check its provenance, relevant vulnerabilities, supported update path, and security-sensitive configuration using available authoritative evidence. Address applicable known risks and state the limits of unavailable checks.

### Applicability

When selecting, upgrading, or configuring a dependency that affects the task's trust or data boundary.

### Rationale

Predictability and maintainability depend on understanding the code being trusted, not assuming an imported library is inherently safe.

### Discouraged Example

```text
Add an unfamiliar archive package because its first search result is convenient;
leave its path extraction defaults unexamined.
```

### Preferred Example

```text
Check the package's maintained source and extraction guidance; verify archive
entries cannot escape the destination, and record the version/security check.
```

### Exceptions

A pinned existing dependency untouched by the task may not warrant a new broad audit. Missing network/advisory access is a limitation to report, not evidence of safety.

### Verification

Record what version/configuration was assessed, which applicable risk was checked, and what remains unverified. Capability/cost selection remains owned by [DEP-001](dependencies.md#dep-001).

