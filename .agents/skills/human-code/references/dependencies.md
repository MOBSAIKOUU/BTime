# Dependencies

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="dep-001"></a>
## DEP-001 — Justify a library against native and existing capabilities

Severity: SHOULD

### Rule

Use native language facilities or existing project dependencies when they meet the requirement clearly. Add a library when its capability, correctness, interoperability, or maintenance benefit outweighs its installation, API, operational, and cognitive cost. Evaluate maintenance and compatibility for the actual environment.

### Applicability

Before introducing or replacing an external dependency.

### Rationale

Simplicity and discoverability improve when developers need fewer external contracts to understand a small operation.

### Discouraged Example

```javascript
import { sumBy } from 'new-utility-package';
const totalCents = sumBy(lines, line => line.cents);
```

### Preferred Example

```javascript
const totalCents = lines.reduce((sum, line) => sum + line.cents, 0);
```

### Exceptions

A maintained existing library, complex protocol, cryptography, localization, or specialist algorithm can be safer and clearer than a homegrown substitute. This rule is not an instruction to reimplement established security primitives.

### Verification

Identify the capability gained, deployment/upgrade implications, and available alternatives. Consult [SEC-003](security.md#sec-003) for security assessment rather than duplicating it.

<a id="dep-002"></a>
## DEP-002 — Expose the useful dependency boundary without concealing behavior

Severity: SHOULD

### Rule

Keep integrations at the responsibility that owns them. Introduce an adapter only when it translates a real domain contract, isolates a volatile dependency, or makes effects understandable. Keep configuration and error behavior discoverable; apply [ABS-001](abstractions.md#abs-001) to wrapper justification.

### Applicability

When integrating a library or adding a facade around an existing dependency.

### Rationale

Traceability improves when consumers can follow the actual operation, while modifiability benefits from a meaningful translation boundary.

### Discouraged Example

```javascript
const databaseLayer = { execute: (...args) => database.execute(...args) };
async function loadOrder(id) {
  return databaseLayer.execute('SELECT * FROM orders WHERE id = ?', [id]);
}
```

### Preferred Example

```javascript
async function loadOrder(id) {
  return database.execute('SELECT * FROM orders WHERE id = ?', [id]);
}
```

### Exceptions

A shared transaction policy, domain translation, compatibility layer, or independently tested integration can justify an adapter. Keep it when it carries a real contract.

### Verification

Trace configuration, calls, failures, and upgrades through the integration. Ensure a wrapper's responsibility adds information rather than just another place to inspect.

