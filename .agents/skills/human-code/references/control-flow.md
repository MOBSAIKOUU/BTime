# Control flow

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="ctl-001"></a>
## CTL-001 — Expose decisions and their branch priority

Severity: SHOULD

### Rule

Use readable conditions and guard clauses where they remove nesting without obscuring cleanup or normal flow. Name a complex predicate when it captures a domain decision; keep simple conditions direct. Preserve short-circuit behavior and the priority of overlapping branches.

### Applicability

When modifying conditionals, nested branches, early exits, or complex boolean expressions.

### Rationale

Comprehensibility and traceability improve when a reader can see which condition wins and why.

### Discouraged Example

```javascript
function shipping(order) {
  if (!order.cancelled) {
    if (!order.collection) return charge(order);
  }
  return 0;
}
```

### Preferred Example

```javascript
function shipping(order) {
  if (order.cancelled || order.collection) return 0;
  return charge(order);
}
```

### Exceptions

Nested branches can express genuinely nested alternatives. A single exit may be idiomatic or necessary for resource handling; choose the shape that exposes the invariant.

### Verification

Walk every branch, including overlapping conditions. Confirm that evaluation order, thrown errors, and side effects are preserved; use a truth table when necessary.

<a id="ctl-002"></a>
## CTL-002 — Keep iteration and execution order visible

Severity: SHOULD

### Rule

Choose idiomatic loops or collection operations that expose ordering, termination, mutation, and concurrency. Use explicit control flow when a callback chain hides those effects; use transformations when they clarify a data pipeline.

### Applicability

When processing collections, mutating state during iteration, scheduling asynchronous work, or changing execution order.

### Rationale

Traceability and predictability depend on seeing when work runs and when it finishes.

### Discouraged Example

```javascript
// Both versions must save each item in order before returning.
async function saveAll(items) {
  for (let i = 0; i < items.length; i++) {
    await save(items[i]);
  }
}
```

### Preferred Example

```javascript
async function saveAll(items) {
  for (const item of items) {
    await save(item);
  }
}
```

### Exceptions

Parallel work is appropriate when ordering and shared-state constraints allow it. A pipeline is often clearer for independent pure transformations. Do not serialize required concurrency for style.

### Verification

Trace one empty and one multi-item input. Verify completion, ordering, loop termination, cancellation, and any shared-state effects that the task actually changes.

