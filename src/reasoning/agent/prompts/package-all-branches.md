---
description: Export every session branch that carries commits the host does not have, one bundle per branch, each with its own branch point. Use when the session cut several branches and all of them must reach the host.
trigger: /package-all-branches
---
> $ARGUMENTS

# Package every session branch

**Scope:** Runs the script and relays its table. It does not choose the branches for the operator and does not run the host review.

A session can cut several branches -- a rewrite, a harness fix, a record. `package_branch.sh` exports the checked-out branch; this exports every branch whose tip the host does not hold, each at the commit the host can apply it onto.

```bash
bash /opt/sandbox/lib/package_all_branches.sh --to=$HOME/workspace/output
```

The script skips a branch that predates the session, because the host already has it; a `backup/` ref, because a backup is a local safety net; and a branch with no commits after its branch point, because it has nothing to send. `--all` packages the pre-existing branches too, `--include=<glob>` and `--exclude=<glob>` narrow the set, and `--dry-run` prints the plan without writing.

Echo the table verbatim. Each row's `base` column is the commit its series applies onto:

```bash
make draft FROM=bundles BUNDLE=<bundle> BRANCH_SUMMARY=<branch-label> BRANCH_FROM=<base>
```

The branch label is the bundle directory's name without the timestamp and the session id. The branches are independent deliveries: do not merge them, and do not re-derive a branch point.
