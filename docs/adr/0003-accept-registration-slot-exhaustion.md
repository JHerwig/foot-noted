# ADR 0003: Accept that bots can exhaust the registration slots

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

Registration on the deployment is public. To bound storage and abuse, the number of accounts is capped. A small cap can be used up by bots or strangers, which locks out people who legitimately want to try the registration.

## Alternatives considered

- **Count only self-registered accounts.** Admin and seeded users would not take up slots, but the cap could still be exhausted.
- **Bot protection** such as a CAPTCHA or an invite code. Reduces the risk, but adds a dependency or friction for reviewers.
- **No cap.** Nobody is locked out, but storage usage is unbounded.

## Decision

The total number of accounts, including the admin and the test user, is capped at 10. The cap is configurable via `.env`. No further bot protection is built beyond rate limiting on registration.

## Consequences

- Bots or strangers can occupy all free slots and block new registrations. This risk is tolerated because the deployment only serves as a presentation of the project.
- Existing accounts, including the test user, keep working when the cap is reached.
- The operator can raise the cap without a code change.
- The admin can delete users in the user overview, which frees their slots. Admin accounts and protected users cannot be deleted.
- A scheduled daily reset of accounts is a possible mitigation. It will be decided after the tech stack is chosen.
- This decision has to be revisited before the application is used for anything beyond a presentation.
