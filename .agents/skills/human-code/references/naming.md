# Naming

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="nam-001"></a>
## NAM-001 — Name the domain value and its semantics

Severity: SHOULD

### Rule

Use established domain terms for variables, functions, types, and modules; expose units, representation, and lifecycle state when a reader could otherwise misinterpret them. Prefer familiar abbreviations only where the audience shares their meaning; remove redundant type or scope words.

### Applicability

When introducing or changing identifiers for domain data or operations.

### Rationale

Comprehensibility and discoverability improve when names identify the same concepts as requirements and callers.

### Discouraged Example

```python
def wait(t):
    time.sleep(t / 1000)
```

### Preferred Example

```python
def wait_for_retry(delay_ms):
    time.sleep(delay_ms / 1000)
```

### Exceptions

A mathematical term, protocol field, or short iterator may be clearer in its established local notation. Preserve public names unless a migration is in scope.

### Verification

Read each identifier with its callers: can a maintainer infer the value's meaning and units without tracing its assignment? Check that renamed references and public contracts remain valid.

<a id="nam-002"></a>
## NAM-002 — Make predicates and related vocabulary consistent

Severity: SHOULD

### Rule

Name boolean values and predicates so their true meaning is apparent at the use site. Reuse the project's term for the same responsibility and distinguish genuinely different concepts; avoid double negatives and names that suggest the opposite branch.

### Applicability

When conditions, flags, related APIs, or misleading identifiers are affected.

### Rationale

Predictability and consistency reduce mental inversion and the need to memorize synonyms.

### Discouraged Example

```javascript
const notInactive = account.status === 'active';
if (notInactive) enableAccountTools();
```

### Preferred Example

```javascript
const isActive = account.status === 'active';
if (isActive) enableAccountTools();
```

### Exceptions

An external schema or existing public flag can require a negative name. Adapt it visibly at the boundary when that helps, without silently changing its meaning.

### Verification

Evaluate names for both true and false cases and compare related call sites. Do not rename unrelated code merely to harmonize terminology.

