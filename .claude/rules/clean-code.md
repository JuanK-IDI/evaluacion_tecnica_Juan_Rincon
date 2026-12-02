# Clean Code Standards

Mandatory, language-agnostic coding rules. They apply to every language, framework, feature, and
refactor. The goal is **clean, readable, maintainable, secure, and robust** code. Architecture and
folder structure are defined in the stack-specific rule files; these rules apply on top of them.

---

## 0. Non-negotiable rules

These rules override convenience and are never waived:

1. **Everything in English.** Identifiers (classes, interfaces, methods, functions, variables,
   constants, parameters, fields, enums, types, DTOs), files, folders, test names, error codes, log
   messages, commit messages, and branch names are written in English. The only exception is
   user-facing copy shown in the UI, which follows the product's language.

2. **No comments.** Code explains itself through good names and small functions. No inline, block,
   banner, `TODO`/`FIXME`, or documentation comments, and no commented-out code; version control
   keeps history. If code seems to need a comment, rename or extract until it does not. The only
   exception is an annotation a framework or tool **requires to work**.

3. **Intent-revealing names.** Names are descriptive, pronounceable, and searchable. No cryptic
   abbreviations, no single letters (except trivial loop indices), no Hungarian notation, no
   meaningless names (`data`, `info`, `tmp`, `obj`, `manager`, `helper`, `util` as a dumping ground,
   or `process`, `handle`, `doWork` without an object).

4. **Idiomatic code.** Identify the language and framework being edited and use their established
   idioms, naming conventions, standard library, and modern features. Write code a seasoned
   practitioner of that stack would recognize as natural and current.

---

## 1. Design principles

### SOLID

| Principle | Apply it as |
|-----------|-------------|
| **S** — Single Responsibility | One unit, one reason to change. Never mix unrelated concerns in one unit. |
| **O** — Open/Closed | Extend behavior by adding code, not by editing stable code, where variation is real. |
| **L** — Liskov Substitution | Implementations honor their contract: no surprising exceptions, no weakened guarantees. |
| **I** — Interface Segregation | Small, focused contracts; clients depend only on what they use. |
| **D** — Dependency Inversion | Depend on injected collaborators, never instantiate them inside the unit that uses them. |

### Dependency injection

- Dependencies are immutable and injected through the constructor (or the framework's idiomatic
  injection function).
- No service locator and no manual instantiation of collaborators inside business logic.
- Wiring happens in the composition root or the framework's injection container.
- Introduce an interface or abstraction only when there is more than one real implementation or a
  real boundary to isolate; otherwise inject the concrete class.

### Simplicity

- **KISS**: the simplest solution that fully solves the problem.
- **YAGNI**: no abstractions, indirection, configuration, or generality "just in case".
- **DRY**: extract real duplication into one unit; do not merge code that is only coincidentally
  similar.
- **Composition over inheritance**; inherit only for genuine "is-a" relationships.
- **Immutability by default**: `readonly`/`const`/`final` and immutable value objects where the
  language supports them.

---

## 2. Naming

- Names say what something is or does, not how.
- **Functions/methods**: verb + noun — `getActiveOffers`, `createReservation`, `validateCapacity`.
- **Booleans**: questions — `isActive`, `hasCapacity`, `canBeCancelled`.
- **Collections**: plural nouns — `offers`, `reservations`.
- **Constants**: no magic numbers or strings — `MAX_CAPACITY`, `DEFAULT_PAGE_SIZE`.
- **No abbreviations**: `calculateAverageCapacity`, not `calcAvgCap`.
- **One word per concept** across the codebase and across backend and frontend (do not mix
  `get`/`fetch`/`retrieve` or `price`/`amount`/`cost` for the same idea).
- **Casing**: the idiomatic casing of the language for types, members, constants, modules, files,
  and folders; be consistent with the surrounding code.

---

## 3. Functions and methods

- **Do one thing.** If describing it needs "and", split it.
- **Small**: aim for <= 20–30 lines.
- **Low complexity**: cyclomatic complexity <= 10; nesting <= 2–3 levels.
- **Guard clauses and early returns** instead of nested `if` pyramids.
- **Few parameters**: aim for <= 3; group related ones into an object.
- **No boolean flag parameters** that switch behavior; split into separate functions.
- **No hidden side effects**: a function named as a query never mutates state.
- **One level of abstraction per function**: do not mix orchestration with low-level detail.
- Prefer **pure functions**; avoid mutating shared state.

```
calculateTotal(order):
    if order is empty:
        return 0
    return sum(order.items)
```

---

## 4. Expressive code instead of comments

- Replace a comment with a well-named variable, constant, function, or type.
- Extract complex conditions into named booleans (`isEligibleForCancellation`).
- Extract a block that "needs a comment" into a function named after that comment.
- Delete dead code immediately.

```
hasAvailableSeats = offer.availableSeats > 0
if hasAvailableSeats:
    ...
```

---

## 5. Formatting and files

- Apply the project's automatic formatter and linter; respect the existing style.
- One top-level public unit per file, following the language's idiom.
- Keep files focused; split a file when it holds more than one responsibility.

---

## 6. Error handling

- Exceptions for **exceptional** conditions; expected business outcomes are return values.
- **Fail fast**: validate preconditions with guard clauses at the start.
- Catch **specific** errors; a catch-all only at a deliberate boundary (global handler).
- **Never swallow errors**: no empty catch blocks; handle meaningfully or let it propagate.
- Raise errors with enough context to diagnose, never to return data.
- **One centralized handler** translates errors into consistent responses with a stable status and
  error code, never a stack trace or internal detail.

---

## 7. Security — OWASP Top 10

| # | Risk | Rules |
|---|------|-------|
| **A01** | Broken Access Control | When authentication exists: protect every entry point, check ownership of the specific resource, never trust client-supplied IDs. When it does not: document the risk and required controls. |
| **A02** | Cryptographic Failures | No hardcoded secrets, keys, or tokens; read them from configuration or secret storage. Secure transport outside local development. |
| **A03** | Injection | Parameterized queries / safe bindings only. Never concatenate external input into queries, commands, or templates. Whitelist dynamic sort and filter fields. |
| **A04** | Insecure Design | Consider abuse cases and limits from design. Enforce rules on the trusted side, never only on the client. Never trust client-computed values such as prices or totals. |
| **A05** | Security Misconfiguration | Restrict docs and diagnostics outside development. Explicit CORS origins. Generic error messages. |
| **A06** | Vulnerable Components | Pin versions, keep dependencies updated, avoid unmaintained or look-alike packages. |
| **A07** | Identification & Auth Failures | When auth exists: expiring, signature-validated tokens; rate-limited login; framework-provided password hashing. |
| **A08** | Software & Data Integrity | Validate payloads before processing; never deserialize untrusted data without control. |
| **A09** | Logging & Monitoring Failures | Log security-relevant events with a proper logger, without PII or secrets; no raw print statements. |
| **A10** | SSRF | Validate and whitelist destination URLs for outgoing requests. |

Cross-cutting:

- **Validate all input at the boundary** before it reaches business logic or persistence.
- **Allowlist text input with anchored regular expressions**: every free-text field sent to the
  API is validated on the server, and mirrored on the client, with a pattern anchored with `^` and
  `$` that fixes the length range, the allowed first and last characters, whether inner
  whitespace is allowed (never leading, trailing, or repeated), and the exact set of special
  characters accepted. Anything not explicitly allowed is rejected. Patterns are named constants,
  never inline literals, and the same pattern is used by backend and frontend.
- Regex allowlisting is defense in depth: it never replaces parameterized queries, output
  encoding, or length limits in the database.
- **Never expose internal models** at the boundary; use dedicated transfer objects.
- **Never return internal details** in errors; log internally, respond generically.
- **Never log** passwords, tokens, connection strings, or personal data.
- Use synthetic data only in tests, seeds, and examples.

---

## 8. Concurrency and performance

- Avoid shared mutable state; when unavoidable, guard it and keep the critical section minimal.
- Guarantee data consistency in the data store (constraints, atomic updates, transactions), not
  with in-process locks.
- Avoid N+1 access and redundant work; fetch exactly the data needed.
- Paginate anything that can return a large collection.
- Never block asynchronous code; propagate cancellation where supported.
- Do not optimize prematurely; measure before claiming an improvement.

### Resilience

- **Idempotency first:** every write that a client may resend carries an idempotency key enforced
  by a unique constraint; a resend returns the original result, a reused key with different data
  is a conflict.
- **Timeouts everywhere:** every network call and every database transaction has an explicit,
  named time limit; nothing waits forever.
- **Retries only where safe:** retry automatically only idempotent operations and only transient
  failures (network, timeout, `503`), with a small bounded count and exponential backoff. Never
  retry validation or business errors. Non-idempotent writes are retried only with the same
  idempotency key.
- **Fail fast and say so:** an unavailable dependency produces a controlled error (`503` with
  `Retry-After`), never a hang or a leaked internal message.
- **Unknown outcomes are a state:** when a write's result is lost, the client shows "unknown" and
  offers "check status" (lookup by key) and "retry (same key)", never a silent new attempt.
- **Circuit breaker** only when calling an external service that can degrade (payment, insurer,
  third-party API): open after consecutive failures, fail fast while open, probe before closing,
  and pair it with a timeout and a fallback. Do not add one for the application's own database;
  the connection pool and timeouts cover it.
- **Concurrency vs parallelism:** request concurrency in a single process is handled by the event
  loop and the connection pool; correctness under several instances comes from the data store
  (constraints, atomic updates), never from in-process locks.
- **Graceful shutdown:** close connections on shutdown so in-flight work is not cut mid-transaction.

---

## 9. Testing

- Test business rules and observable behavior, not implementation details.
- Names: `method_scenario_expectedResult` (e.g. `createReservation_whenOfferInactive_rejectsRequest`).
- Arrange / Act / Assert.
- Every fixed defect gets a regression test.
- Tests obey every rule in this file: English, no comments, clean names.

---

## 10. Definition of done

- [ ] English only (except UI copy); no comments; intent-revealing names.
- [ ] Idiomatic, modern use of the language and framework.
- [ ] Small, single-purpose functions; guard clauses; no flag parameters.
- [ ] Dependencies injected; abstractions only where justified.
- [ ] All input validated at the boundary; parameterized data access only.
- [ ] No secrets or personal data in code or logs.
- [ ] Errors handled centrally with stable codes; no empty catch blocks.
- [ ] No duplication, no speculative generality, simplest working solution.
- [ ] Tests added or updated; tests, lint, and build pass.
