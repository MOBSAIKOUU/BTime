# Code review

Apply these rules within the coordinator's priority and requested scope.
Examples illustrate decisions; respect the target language's idioms.

<a id="rev-001"></a>
## REV-001 — Report concrete consequences and proportionate repairs

Severity: SHOULD

### Rule

Ground each finding in affected code and a plausible failing input, execution path, or maintenance consequence. Prioritize correctness, security, and data integrity first; use the seven readability dimensions for concrete understanding problems. Recommend a repair proportional to the scope and distinguish unverified risks from demonstrated defects.

### Applicability

When reviewing code or explaining an engineering concern.

### Rationale

Comprehensibility and modifiability improve when the author can reproduce the issue and understand what must change.

### Discouraged Example

```text
This function is messy. Rewrite it using a strategy pattern.
```

### Preferred Example

```text
The authorization branch reads the client-overwritten ownerId, so a caller can
edit another user's document by supplying their own ID. Check trusted document
ownership before merging permitted fields; add a cross-owner rejection test.
```

### Exceptions

Some system-level concerns cannot be reproduced locally. Describe the evidence and missing context rather than claiming certainty; architectural review may appropriately consider multiple modules.

### Verification

For each finding identify location, trigger/evidence, consequence, priority, and actionable recommendation. Exclude hypothetical issues with no credible task-relevant consequence.

<a id="rev-002"></a>
## REV-002 — Separate defects from contextual preferences

Severity: SHOULD

### Rule

Evaluate naming, flow, cohesion, indirection, locality, and consistency against the actual project and language. Treat a stylistic alternative as optional unless it causes a concrete comprehension or maintenance problem; accept justified exceptions and avoid numerical proxies for quality.

### Applicability

When deciding whether a readability observation deserves a finding.

### Rationale

Consistency and discoverability benefit from relevant conventions, while ungrounded preferences create churn and hide important findings.

### Discouraged Example

```text
This function is longer than my preferred limit, so split it into more files.
```

### Preferred Example

```text
The function's parsing loop is cohesive and follows the project convention.
No finding on length alone. If a distinct policy is hidden inside it, identify
that policy and the concrete navigation/change cost before proposing extraction.
```

### Exceptions

A project may explicitly enforce a format, lint rule, or interface constraint. Report the actual requirement rather than presenting it as universal engineering truth.

### Verification

Check whether a reasonable author can retain the current implementation without a concrete defect or task-relevant cost. Label optional suggestions and keep them below consequential findings.

