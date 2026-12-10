# Performance

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="per-001"></a>
## PER-001 — Meet required resource bounds with a clear algorithm

Severity: SHOULD

### Rule

Choose an algorithm and data flow appropriate to expected input scale and established latency, memory, or throughput requirements. Avoid unnecessary repeated work or unbounded materialization where it violates those requirements. A required bound has higher priority than readability preferences.

### Applicability

When processing growing data, introducing repeated computation, or implementing a stated resource constraint.

### Rationale

Predictability and traceability improve when resource growth follows a visible algorithm rather than hidden buffering.

### Discouraged Example

```javascript
// Given reusable rows, scan the entire list once for every requested key.
const totals = keys.map(key => rows.filter(row => row.key === key).length);
```

### Preferred Example

```javascript
const counts = new Map();
for (const row of rows) counts.set(row.key, (counts.get(row.key) ?? 0) + 1);
// Preserve strict equality: NaN never matched the original filter.
const totals = keys.map(key => Number.isNaN(key) ? 0 : (counts.get(key) ?? 0));
```

### Exceptions

For tiny bounded data the direct scan may be clearer and fast enough. An index trades memory for repeated work; use a streaming design when memory is constrained instead.

### Verification

Identify expected scale and growth in work/storage. Verify required bounds with suitable inputs; inspect hidden allocations, I/O, and backpressure where relevant.

<a id="per-002"></a>
## PER-002 — Use evidence to justify non-obvious optimization

Severity: SHOULD

### Rule

Measure or otherwise substantiate the actual bottleneck before trading clarity for optimization beyond established requirements. Keep a clear baseline, verify equivalent behavior, and document the non-obvious invariant or trade-off next to the optimized operation.

### Applicability

When proposing caching, batching, special representations, or other performance-driven complexity.

### Rationale

Modifiability and comprehensibility improve when maintainers know why complexity exists and whether its benefit still applies.

### Discouraged Example

```text
Replace readable date parsing with a custom parser because it might be faster,
without a workload, profile, or equivalent-behavior check.
```

### Preferred Example

```text
Profile the real import workload first. If parsing dominates, compare a proposed
parser against the baseline on representative valid/failure inputs and record
the measured benefit and supported format contract.
```

### Exceptions

A known algorithmic bound or explicit performance requirement can justify a better algorithm before profiling. Measurements must fit the claim; a microbenchmark alone does not establish production latency.

### Verification

Compare correctness and resource evidence before/after under representative conditions. Retain the reason for a non-obvious optimization and report uncertainty rather than invented gains.

