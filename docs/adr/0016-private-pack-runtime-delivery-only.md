# ADR-0016: The private pack reaches players only through claim-gated runtime delivery

**Date**: 2026-12-17
**Status**: proposed (OpenSpec change `architettura-dell-app`); the switch-on date is an owner decision
**Deciders**: coordinator (architecture review); owner (timing)

## Context

Private content may reach only authorised members of the owner's groups (`content-licensing`). A runtime mode
already exists and is tested: after sign-in, an account with the `pack` claim downloads the versioned pack from
Storage and caches it for offline use. Today a deploy uses it only when asked (`runtime_pack` input).

## Decision

- Runtime delivery is the only release mode once the owner switches it on; no public build contains private text
  (`check-public-bundle` fails the build otherwise, and the deploy refuses such a build).
- Revocation removes the claim and revokes the user's refresh tokens (a small Cloud Function); the client purges the
  cached pack when the claim is missing at the next connection.

## Alternatives Considered

### Alternative 1: Keep the pack in the bundle until a public opening

- **Pros**: no extra download at first start.
- **Cons**: the bundle of a public site can be read by anyone who loads it.
- **Why not**: licensing exposure without benefit; the runtime mode is ready.

## Consequences

### Positive

- The public build is SRD and original content only; the license boundary is enforced by the build and the deploy.

### Negative

- Group members download the pack once after signing in.

### Risks

- A stale cached pack after revocation while offline → purged at the next connection, as the spec requires.
