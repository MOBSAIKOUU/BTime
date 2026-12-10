# Abstractions

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="abs-001"></a>
## ABS-001 — Require an identifiable benefit from indirection

Severity: SHOULD

### Rule

Prefer the simplest sufficient implementation until a helper, wrapper, interface, or reusable module solves an identifiable problem. Apply DRY to shared knowledge that must evolve together; tolerate similar code with different reasons to change. Use KISS and YAGNI to question speculative extension points, not to ignore known requirements.

### Applicability

Before adding abstraction, generalizing repeated code, or expanding a focused change into reusable infrastructure.

### Rationale

Traceability and locality suffer when readers traverse layers that add no decision or meaningful boundary.

### Discouraged Example

```javascript
function formatTotal(cents) {
  return totalFormatter.format(cents);
}
const totalFormatter = { format: cents => `${cents} cents` };
```

### Preferred Example

```javascript
function formatTotal(cents) {
  return `${cents} cents`;
}
```

### Exceptions

An established extension contract, multiple real implementations, independent policy, or a proven testing/maintenance boundary may justify indirection. A required future capability is a requirement, not speculation.

### Verification

Name the current problem the abstraction solves and compare the reader's execution path before/after. Ensure a new task can be completed without unrelated framework work.

<a id="abs-002"></a>
## ABS-002 — Choose composition, inheritance, and patterns for their contracts

Severity: SHOULD

### Rule

Use composition when independently variable behavior can be supplied directly. Use inheritance when substitutability and shared lifecycle semantics are real requirements. Introduce a design pattern only when its responsibilities and costs match the actual problem.

### Applicability

When choosing relationships between types/components or proposing a named pattern.

### Rationale

Modifiability and predictability improve when relationships express real contracts instead of organizational convenience.

### Discouraged Example

```python
class CsvExport:
    def __init__(self, sink):
        self.sink = sink

class JsonLinesExport(CsvExport):
    def write(self, row):
        self.sink.write(json.dumps(row) + '\n')
```

### Preferred Example

```python
class JsonLinesExport:
    def __init__(self, sink):
        self.sink = sink

    def write(self, row):
        self.sink.write(json.dumps(row) + '\n')
```

### Exceptions

A framework may require an inheritance hierarchy, and a base class may genuinely define a substitutable contract. Do not replace a suitable hierarchy solely to prefer composition.

### Verification

Check substitutability, lifecycle ownership, and which behavior varies independently. Explain what a pattern buys in this codebase and what navigation it adds.

