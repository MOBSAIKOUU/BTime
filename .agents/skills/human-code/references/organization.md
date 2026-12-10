# Organization

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="org-001"></a>
## ORG-001 — Locate code by responsibility and change context

Severity: SHOULD

### Rule

Place related behavior where project conventions lead maintainers to look for it. Keep cohesive features and their relevant data close; separate concerns when they have different reasons to change. Split files or modules for a meaningful boundary, not to meet a universal size or folder prescription.

### Applicability

When adding/moving files, choosing module boundaries, or separating concerns.

### Rationale

Discoverability and locality improve when the location predicts the responsibility and common changes do not span unrelated areas.

### Discouraged Example

```text
helpers/
  shipping.py   # business shipping policy among unrelated helpers
orders/
  checkout.py   # imports that policy
```

### Preferred Example

```text
orders/
  checkout.py
  shipping.py   # same policy, near its owning feature
```

### Exceptions

An established layered structure, shared domain owner, generated code, or packaging constraint may provide a better home. Do not move unrelated code to impose this example's layout.

### Verification

Locate the implementation starting from a user-visible feature or bug report. Check whether a typical focused change crosses fewer unrelated boundaries without increasing coupling.

<a id="org-002"></a>
## ORG-002 — Make dependency direction and public boundaries deliberate

Severity: SHOULD

### Rule

Expose the smallest interface needed by actual consumers. Keep internal representations private where the language permits it, and direct dependencies toward stable responsibilities rather than creating cycles or making domain logic depend on a presentation layer.

### Applicability

When connecting modules, widening an interface, changing dependency direction, or exposing internal state.

### Rationale

Modifiability and consistency improve when changes remain behind understandable contracts.

### Discouraged Example

```javascript
// Domain calculation imports a UI-owned threshold.
import { freeShippingThreshold } from '../ui/checkout.mjs';
export const shippingFee = subtotal => subtotal >= freeShippingThreshold ? 0 : 500;
```

### Preferred Example

```javascript
// Move the original policy export unchanged to domain/shipping-policy.mjs.
// Both UI and calculation import that same policy; do not replace its value.
import { freeShippingThreshold } from './shipping-policy.mjs';
export { freeShippingThreshold } from './shipping-policy.mjs';
export const shippingFee = subtotal => subtotal >= freeShippingThreshold ? 0 : 500;
```

### Exceptions

A framework boundary, existing architectural convention, or deliberate dependency inversion can require a different direction. Public data structures may be the idiomatic interface; avoid privacy wrappers without benefit.

### Verification

Trace dependencies in both directions and inspect actual consumers. Check for cycles, accidental public contracts, and dependencies on a less stable layer.

