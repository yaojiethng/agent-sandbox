# The feature map's inclusion rules

**Status:** open

## Context

The map names what the harness provides, and nothing in the tree states what qualifies for a row. The four features the operator named are the first evidence the rule has to admit: a bash-command invocation system routed through the `Makefile`; pi as the main runtime with OpenCode as the dispatch option; the runtime running in a container; and the skills that constitute the engineering environment. They are coupled to each other, and the coupling is a fact the map shows, not a defect it resolves.

Three scopes hold the rows: what runs in a container, what runs on the host, and what this repository does for itself under dogfooding. A feature carries one surface, the code or the instruction surface, and one scope.

## Options Considered

**A mechanism in two scopes, as one row with its instances listed.** The row keeps the mechanism whole and names where it lands. It also makes the row's scope a judgement: a reader decides which scope the row reports under, two readers disagree, and nothing derives the answer.

**A mechanism in two scopes, as two rows that name each other.** Each row carries one evidence root, so its scope follows from the tree. The cost is a duplication a reader resolves by following the link.

## Decision

The unit is a feature: one name, one evidence root, one scope. A mechanism that appears in two scopes is two rows that name each other, and the two `AGENTS.md` layers are the worked case: the provider layer ships in the image, the project layer belongs to the repository.

A row's scope is derived from its evidence root, and [`src/build/container-interface.json`](../../src/build/container-interface.json) is the authority for what reaches a container. It declares every source that ships, so the container and dogfooding rows read it rather than restating it, and a declaration that contradicts it is refused.

## Consequences

Nothing declares what runs on the host. The manifest covers the container case only, so the host scope has no evidence root and no derivation: its roots are a hand-kept list until a declaration exists.

The rule set cannot be a new convention-skill inside one iteration, because `instruction-authoring` step 6 holds an agent-written skill in `.agents/drafts/` until the operator releases it. The rules land where a contract already lives, and a gate carries what is mechanical.
