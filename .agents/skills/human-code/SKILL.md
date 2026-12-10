---
name: "human-code"
description: "Use when generating, modifying, refactoring, or reviewing code where human readability, maintainability, and simple, explicit behavior matter, especially when naming, control flow, cohesion, or unnecessary indirection makes changes hard to understand."
---

# Human Code

Reduce the effort humans need to locate, understand, debug, and safely modify
code. Work within the requested scope and the language's established idioms.
This is engineering guidance, not a formatter, framework, automatic rewrite, or
substitute for tests or comprehensive security analysis.

## Decision priorities

Apply this engineering trade-off order within the host's instruction hierarchy:

1. Correctness, security, and data integrity.
2. Explicit user requirements and project constraints, including required performance.
3. Existing architectural and coding conventions.
4. Human readability.
5. Maintainability and simplicity.
6. Optimization beyond established performance requirements.

Do not preserve an unsafe or incorrect convention. When applicable rules conflict,
identify the actual constraints and consequences, apply this order, and choose
the sufficient solution with the lowest reasonable cognitive/maintenance cost.
Explain consequential deviations affecting contracts, architecture, security, or
maintainability; routine style choices do not need an essay.

## Principles

- Prefer readable, direct behavior over cleverness, implicit magic, and needless complexity.
- Prefer meaningful names to comments that merely repeat visible syntax.
- Keep cohesive behavior together; avoid arbitrary decomposition and indirection.
- Understand the current problem before generalizing for speculative reuse.
- Use appropriate abstractions and evidence-based optimization.
- Make focused changes; preserve unrelated behavior and established idioms.

Assess discoverability, comprehensibility, traceability, predictability,
modifiability, locality, and consistency. Fewer lines, shorter functions, more
files, and a particular paradigm are not universal measures of readability.

## Load references by affected responsibility

References are not loaded automatically. Before making or reviewing a relevant
decision, **read the corresponding file below** and apply the rules in scope.
Read only the files needed by the task; do not preload the full catalog. If a
new responsibility emerges, read its reference then. An ordinary focused change
usually needs a subset even though it passes through an operation workflow.

| Read this reference | When the task affects |
| --- | --- |
| [Naming](references/naming.md) | Identifiers, domain terms, booleans, units, or naming consistency |
| [Control flow](references/control-flow.md) | Conditions, nesting, loops, execution order, or concurrency |
| [Functions](references/functions.md) | Responsibilities, signatures, return values, decomposition, or effects |
| [Abstractions](references/abstractions.md) | A proposed helper/wrapper/interface, deduplication, pattern, or type relationship |
| [Organization](references/organization.md) | File placement, module boundaries, dependency direction, or public/private interfaces |
| [Documentation](references/documentation.md) | Comments, public API docs, non-obvious constraints, or architectural decisions |
| [Dependencies](references/dependencies.md) | Library selection, maintenance, integration, or dependency complexity |
| [Error handling](references/error-handling.md) | Preconditions, failure states/messages, propagation, recovery, or cleanup |
| [Testing](references/testing.md) | Behavioral verification, regression cases, test design, mocks, or isolation |
| [Security](references/security.md) | Untrusted input, authentication/authorization, secrets, sensitive data, or dependency security |
| [Performance](references/performance.md) | Algorithms, resource growth, a required performance bound, or an optimization proposal |
| [Refactoring](references/refactoring.md) | A change whose purpose is structural readability or maintainability improvement |
| [Code review](references/code-review.md) | Reviewing code or deciding whether/how to report findings |

Related rule links identify canonical ownership; they do not require loading
every linked topic. Read another reference when its responsibility is actually
part of the task. A missing relevant file is a limitation to report, not a reason
to invent its rules or silently claim the review was complete.

## Generation

1. Establish requested behavior, input/output contracts, constraints, and project
   conventions. Inspect nearby code and relevant dependencies when available.
2. Select references by the responsibilities above. Choose the simplest sufficient
   implementation and add only the behavior and supporting structure required.
3. Implement, review against applicable rules, and verify real behavior with
   relevant checks. Check failure paths and requirements that the task touches.

## Modification

1. Understand the requested change, affected code/callers, existing behavior,
   conventions, and constraints; read the relevant topic references.
2. Change the responsible code and necessary dependents while preserving unrelated
   functionality and public contracts. Do not turn a focused change into
   unsolicited refactoring or architectural restructuring.
3. Review the diff against applicable rules and verify affected behavior and
   likely regressions with suitable existing or additional checks.

## Refactoring

1. Identify a specific comprehension/maintenance problem and establish observable
   behavior. Read the refactoring reference and the affected topic references.
2. Choose a proportionate improvement and make incremental changes. Preserve
   public contracts, errors, ordering, effects, and behavior unless a change is
   explicitly authorized. State intentional corrections separately.
3. Run regression checks or equivalent verification; review whether the concrete
   problem improved without moving complexity elsewhere or widening scope.

## Review

1. Establish review scope and relevant contracts; inspect implementation and
   callers. Read code-review.md and the references for affected responsibilities.
2. Identify concrete defects and understanding/maintenance problems. Trace actual
   consequences and rank findings by impact under the decision priorities.
3. Report actionable, proportionate findings with location, evidence/trigger,
   consequence, and recommended repair. Distinguish correctness/security risks,
   maintainability concerns, and optional preferences. Review alone does not
   authorize editing files.

## Final verification and report

- Compare the result to requested functionality, scope, project constraints, and
  applicable rules. Check relevant public contracts and failure/effect paths.
- Run suitable available tests/checks and inspect actual outcomes. For review,
  substantiate findings without modifying the code unless separately requested.
- Report the outcome, important trade-offs/deviations, actual verification, and
  material gaps. Do not claim tests, performance gains, security coverage, or
  compatibility that was not established. Avoid narrating every minor style choice.
