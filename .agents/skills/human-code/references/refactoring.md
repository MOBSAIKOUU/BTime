# Refactoring

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="ref-001"></a>
## REF-001 — Establish and preserve observable behavior

Severity: SHOULD

### Rule

Identify the concrete understanding/maintenance problem, establish current behavior and public contracts, then refactor in small verified steps. Remove unnecessary complexity only while preserving authorized inputs, outputs, errors, order, effects, and interfaces; separate intended behavior changes explicitly.

### Applicability

When changing structure primarily to improve readability or maintainability.

### Rationale

Modifiability and predictability improve when a reader can distinguish structural simplification from a behavioral migration.

### Discouraged Example

```javascript
// Contract includes retaining the original order.
const active = users.filter(user => user.active);
// Discouraged refactor: active.sort(byName) silently changes that order.
```

### Preferred Example

```javascript
// Preserve the contract while naming the actual predicate when useful.
const isActive = user => user.active;
const active = users.filter(isActive);
```

### Exceptions

The user may authorize a behavior or API change alongside a refactor. A demonstrated existing defect may require correction, but state and verify it rather than calling it behavior preservation.

### Verification

Run relevant regression checks before/after, including effects and branch boundaries. Review public-interface and ordering changes; report what could not be verified.

<a id="ref-002"></a>
## REF-002 — Keep improvement proportional to the requested problem

Severity: SHOULD

### Rule

Choose the smallest refactor that resolves the identified problem and keep unrelated restructuring out of the change. Remove obsolete code related to that improvement when it is demonstrably unused; preserve unrelated conventions and functionality.

### Applicability

When a focused modification tempts broader cleanup or a refactor reveals adjacent issues.

### Rationale

Locality and traceability improve when reviewers can connect each edit to the task and assess its consequences.

### Discouraged Example

```text
Rename a misleading timeout parameter and also reorganize unrelated networking
modules into a new architecture in the same change.
```

### Preferred Example

```text
Rename the parameter and its relevant callers, preserve the timeout contract,
and record the unrelated architecture concern separately if it is consequential.
```

### Exceptions

A larger coordinated change may be necessary to preserve a contract, eliminate a cycle, or satisfy the explicit requested scope. Explain that dependency and keep verification proportional.

### Verification

Map each changed responsibility to the requested problem or a necessary dependency. Compare behavior and scope, not merely the size of the diff.

