# ADR-0016: The private pack reaches players only through claim-gated runtime delivery

**Date**: 2026-12-17 (revised after the owner's answer and the independent review)
**Status**: proposed (OpenSpec change `architettura-dell-app`); switch-on before the next campaign (owner, 2026-12-17)
**Deciders**: coordinator (architecture review); owner (timing: "the best thing, as long as my friends and I have
easy access to everything")

## Context

Private content may reach only authorised members of the owner's groups (`content-licensing`). A runtime mode
already exists and is tested: after sign-in, an account with the `pack` claim downloads the versioned pack from
Storage and caches it for offline use. Today a deploy uses it only when asked (`runtime_pack` input).

## Decision

- Runtime delivery becomes the only release mode before the next campaign; no public build contains private text
  (`check-public-bundle` fails the build otherwise, and the deploy refuses such a build).
- **Zero friction.** The pack downloads by itself right after sign-in, with no extra step, and is cached for offline
  use. Before deciding that an account has no access, the client forces a token refresh (a claim granted a minute ago
  is not in a token minted an hour ago).
- **Nobody loses access at the switch.** The coordinator runs `scripts/pack/pack-access.ts list` (read-only,
  production credentials) and grants the claim to every current group account through the live-data ladder, with
  the owner's yes on the apply. One release ships both the bundled and the runtime pack; the bundled copy goes only
  when the diagnostics count every active group account with the runtime pack cached.
- **An account without the claim** sees a plain message and a "Request access" button; the request reaches the owner,
  who grants it with the same script.
- **Revocation within one request.** Grants are claims (cheap to check); negatives are authoritative. The revoke
  function removes the claim, revokes refresh tokens and writes `packRevokedAt` on the user document (admin-only
  field). Storage rules read it with a cross-service `firestore.get()`, so a token minted before the revocation is
  refused at its next download. The client purges the cached pack at its next connection. `blocked` and `admin` stay
  read from the user document, as today: a claims-only check would let an old token work for up to an hour.

## Alternatives Considered

### Alternative 1: Keep the pack in the bundle until a public opening

- **Pros**: no extra download at first start.
- **Cons**: the bundle of a public site can be read by anyone who loads it.
- **Why not**: licensing exposure without benefit; the runtime mode is ready.

### Alternative 2: Claims only for revocation

- **Pros**: no document read in rules.
- **Cons**: an ID token minted before the revocation keeps working until it expires (up to one hour).
- **Why not**: the maximum revocation latency is one request.

## Consequences

### Positive

- The public build is SRD and original content only; the license boundary is enforced by the build and the deploy.

### Negative

- Group members download the pack once after signing in (automatic).
- One Firestore read per pack download (Storage rules), and the user-document read in Firestore rules stays.

### Risks

- A stale cached pack after revocation while offline → purged at the next connection, as the spec requires.
- Pack portraits are served by download tokens, which rules do not check: a revoked account that kept their URLs can
  open them until the next pack version rotates the tokens.
