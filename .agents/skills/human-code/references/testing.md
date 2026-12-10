# Testing

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="tst-001"></a>
## TST-001 — Verify observable contracts and likely regressions

Severity: SHOULD

### Rule

Test behavior that matters to callers with independently derived expectations. Include relevant boundaries, failure paths, and a regression case for a demonstrated bug. Choose coverage by the consequence and likelihood of a break, not a universal percentage or implementation-shaped assertion.

### Applicability

When introducing/changing behavior or choosing verification for a refactor or defect.

### Rationale

Modifiability and predictability improve when tests catch a wrong branch, lost effect, or broken contract rather than merely echoing source.

### Discouraged Example

```javascript
const expected = totalCharge(lines);
assert.equal(totalCharge(lines), expected);
```

### Preferred Example

```javascript
assert.equal(totalCharge([
  { unitCents: 1, quantity: 1, discountPercent: 50 },
  { unitCents: 1, quantity: 1, discountPercent: 50 },
]), 2); // Per-line rounding is part of the contract.
```

### Exceptions

A prose correction or trivial non-behavioral edit may need inspection instead of a new test. Complex systems can require integration, property, or manual verification; state what was actually checked.

### Verification

Name a plausible incorrect implementation the check rejects. Confirm expectations are hand-derived or independently specified; record real command outcomes and gaps.

<a id="tst-002"></a>
## TST-002 — Make tests readable and isolated at real boundaries

Severity: SHOULD

### Rule

Keep setup, action, and meaningful assertions easy to distinguish. Isolate shared state, time, and resources as needed for repeatable behavior. Prefer real local collaborators; mock a costly or external boundary only when it is necessary and preserve the effects the test depends on.

### Applicability

When building tests, fixtures, mocks, or test cleanup.

### Rationale

Comprehensibility and consistency improve when a failed test explains the broken behavior instead of the mechanics of a mock.

### Discouraged Example

```python
# The fake's return value is asserted, not the reservation behavior.
store.reserve.return_value = True
assert store.reserve('book', 1) is True
```

### Preferred Example

```python
stock = {'book': 2}
remaining = reserve(stock, [{'sku': 'book', 'quantity': 1}])
assert remaining == {'book': 1}
assert stock == {'book': 2}
```

### Exceptions

A remote service, expensive process, nondeterministic clock, or unavailable environment can justify a focused double. A separate integration check may still be needed for its actual boundary contract.

### Verification

Run tests independently and in the suite. Check whether stale shared state or incomplete doubles can make an incorrect implementation pass; use names that identify the behavior.

