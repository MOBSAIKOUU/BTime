# Functions

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="fun-001"></a>
## FUN-001 — Keep one coherent responsibility at the right level

Severity: SHOULD

### Rule

Group operations that implement one understandable responsibility. Extract a function when its name exposes a useful concept, isolates a changeable policy, or separates levels of detail. Keep a coherent sequence together when extraction only makes readers jump between trivial helpers. Use pure computation where it simplifies reasoning.

### Applicability

When introducing a function, decomposing existing behavior, or evaluating function length.

### Rationale

Locality and comprehensibility depend on cohesion, not a numerical line limit.

### Discouraged Example

```python
def invoice_total(lines):
    return calculate(lines)

def calculate(lines):
    return sum(line.price_cents * line.quantity for line in lines)
```

### Preferred Example

```python
def invoice_total(lines):
    return sum(line.price_cents * line.quantity for line in lines)
```

### Exceptions

A helper may be justified by independent policy, reuse, testing a real boundary, or a public interface even when its body is small. Long cohesive parsers or state transitions may remain intact.

### Verification

Explain each extracted responsibility in domain terms. Check whether a reader understands the caller with less unrelated navigation and whether behavior remains verified.

<a id="fun-002"></a>
## FUN-002 — Make inputs, results, and effects apparent

Severity: SHOULD

### Rule

Design parameters around actual domain inputs; distinguish optional values and avoid mode flags that combine unrelated contracts. Return explicit results and make mutation, I/O, or other side effects visible in the API and surrounding code. Do not hide work in misleading query-like names.

### Applicability

When designing signatures, return values, side effects, or public function contracts.

### Rationale

Predictability and modifiability improve when callers can see what must be supplied and what can change.

### Discouraged Example

```javascript
function update(cart, value) {
  cart.deliveryFeeCents = value;
  return cart;
}
```

### Preferred Example

```javascript
function setDeliveryFeeCents(cart, deliveryFeeCents) {
  cart.deliveryFeeCents = deliveryFeeCents;
  return cart;
}
```

### Exceptions

Established APIs, performance constraints, or language idioms can justify mutation, positional parameters, sentinel returns, or flags. Preserve such public contracts during focused changes unless explicitly authorized to migrate them.

### Verification

Read representative callers without opening the implementation. Check omitted/empty results, effect visibility, aliasing, and authorized public-interface changes.

