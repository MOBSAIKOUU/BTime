# Error handling

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="err-001"></a>
## ERR-001 — Represent failure and recovery explicitly

Severity: SHOULD

### Rule

Propagate failures with useful context or handle them with a defined recovery outcome. Validate operation preconditions at the owning boundary; trust-boundary validation belongs to [SEC-001](security.md#sec-001). Distinguish absence, expected rejection, and unexpected failure; do not silently convert a failure into success or retry without understanding effects.

### Applicability

When changing validation, error propagation, recovery, result types, or user-facing failure messages.

### Rationale

Predictability and traceability improve when callers can distinguish what happened and what they can do next.

### Discouraged Example

```javascript
// Defect: a failed save is reported as successful.
async function saveOrder(order) {
  try { await store.save(order); } catch {}
  return { saved: true };
}
```

### Preferred Example

```javascript
// Intentional correction: rejection reaches the caller.
async function saveOrder(order) {
  await store.save(order);
  return { saved: true };
}
```

### Exceptions

A best-effort operation may legitimately tolerate a failure when that outcome is part of its contract and appropriately observable. Catching solely to translate an error can help a boundary; retain diagnostic cause without leaking sensitive data.

### Verification

Exercise success, expected rejection, and downstream failure. Confirm returned states/messages and retry behavior match the real outcome and do not expose sensitive details.

<a id="err-002"></a>
## ERR-002 — Tie resource cleanup to ownership and lifetime

Severity: SHOULD

### Rule

Make the owner of a file, connection, lock, cursor, or subscription responsible for its release on success, failure, early return, and cancellation. Prefer the language's structured lifetime construct when it makes ownership clear.

### Applicability

When acquiring resources or adding exits to resource-owning code.

### Rationale

Traceability and modifiability improve when lifetime is visible and a new branch cannot quietly leak a resource.

### Discouraged Example

```python
# Defect: an exception while parsing leaves the file open.
file = open(path)
rows = parse(file)
file.close()
```

### Preferred Example

```python
# Intentional correction: close also runs on parsing failure.
with open(path) as file:
    rows = parse(file)
```

### Exceptions

Some resources have a deliberate shared or externally managed lifetime. A caller-owned resource should not be closed by a borrower; document ownership at the interface.

### Verification

Trace acquisition to release across exceptional and cancellation paths. Verify that cleanup does not suppress the primary failure or release a resource still owned by a caller.

