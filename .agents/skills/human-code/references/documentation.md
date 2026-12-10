# Documentation

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="doc-001"></a>
## DOC-001 — Explain the constraint or reasoning the code cannot show

Severity: SHOULD

### Rule

Use names and structure for visible behavior. Write comments for intent, non-obvious constraints, trade-offs, invariants, or external facts a future maintainer must preserve. Keep comments adjacent to the decision and update them with behavior.

### Applicability

When adding or modifying comments or code whose correctness depends on non-obvious context.

### Rationale

Comprehensibility improves when comments add missing knowledge rather than forcing readers to reconcile duplicated syntax descriptions.

### Discouraged Example

```javascript
// Round the amount.
const lineCents = Math.round(discountedCents);
```

### Preferred Example

```javascript
// The billing contract rounds each line before adding invoice totals.
const lineCents = Math.round(discountedCents);
```

### Exceptions

Teaching material, generated API docs, or unfamiliar domain notation may need more explanation. A comment cannot repair a misleading identifier indefinitely when renaming is safe and in scope.

### Verification

Ask what information would be lost if the comment disappeared. Check that the stated reason still matches the implementation and relevant external contract.

<a id="doc-002"></a>
## DOC-002 — Document contracts and consequential decisions accurately

Severity: SHOULD

### Rule

Document public API inputs, outputs, failures, effects, and compatibility constraints that callers cannot infer safely. Record consequential architectural choices with their context and trade-offs; update or remove stale documentation when changing the associated contract.

### Applicability

When exposing/changing public behavior or making an architectural decision that future maintainers must understand.

### Rationale

Discoverability and predictability improve when callers and maintainers can find the real contract without reverse engineering.

### Discouraged Example

```python
# Return the reservation.
def reserve(stock, requests):
    ...
```

### Preferred Example

```python
def reserve(stock, requests):
    """Return new stock; reject invalid/insufficient requests without changing input."""
    ...
```

### Exceptions

An internal obvious helper may need no docstring. Preserve the project's documentation system rather than creating a new architectural-record process for a routine change.

### Verification

Compare docs and examples to actual valid, failure, and side-effect paths. Ensure the documented contract is discoverable and meaningful decisions include their reason.

