# Security Specifications & Rules Design (TDD)

## 1. Data Invariants
1. **User Profile Invariant**: A user document must align with the authenticated session (`request.auth.uid == userId`). It cannot contain custom admin capabilities, and its `uid` and `createdAt` fields are immutable.
2. **Game Invariant**: A Monopoly game room requires a valid host ID. The `gameId` and `createdAt` states are immutable.
3. **Temporal Invariant**: Creation must write `createdAt == request.time`. Any update must write `updatedAt == request.time`.

## 2. Threat Analysis (The Dirty Dozen Payloads)
Below are 12 security threat payloads designed to challenge auth boundaries:
1. **PII Exposure / Reading arbitrary profiles**: Checking if non-signed-in users can fetch or list profiles. (DENIED)
2. **Identity Spoofing**: Editing another user's profile nickname or stats representing an arbitrary `uid`. (DENIED)
3. **Immutability Breach (User ID)**: Trying to update own `uid` to hijack another account link. (DENIED)
4. **Retroactive Timestamping**: Attempting to set `createdAt` in the future for fake longevity. (DENIED)
5. **Self-Awarding achievements**: Unlocking locked figures or achievements without validated state progression. (Denied via Client validation, Secured profile locks)
6. **Lobby Hijacking**: Non-host user marking themselves as the host of an ongoing game. (DENIED)
7. **Game ID Forgery**: Renaming the `gameId` field during a state change. (DENIED)
8. **Negative Money Injection**: Setting player money balance to -99999 or extremely large values. (DENIED)
9. **Skipping Turn Indices**: Manually decrementing `currentTurnIndex` to steal turns. (DENIED)
10. **State Corruption (String Poisoning)**: Writing a massive 1MB noise text into `lastActionText` to exhaust read bandwidth. (DENIED)
11. **Spoofed Winner Entry**: Completing a game prematurely and claiming `winnerId` without bankrupting others. (DENIED)
12. **Double Join Attack**: Pushing duplicate socket entries representing identical participant keys. (DENIED)

## 3. Rules Strategy
We will implement safe validation predicates:
- `isValidId(id)` checking regular identifiers.
- `isValidUser(data)` enforcing shape guidelines on user docs.
- `isValidGame(data)` ensuring valid player states, statuses, boundaries, and timestamps.
- Global Fortress defaults rejecting any unmatched collections.
