---
name: communication-principle-make-your-referents-reachable
description: "Apply when you reach outside the text for a referent: a label the chat defined, a term in your context window, an earlier version's wording, or a path. Make it reachable: define it here, link what the reader can open, or name where to get it."
metadata:
  intent: "No prerequisite a sentence leans on is left unreachable; the reader who cannot reach it cannot understand what the text says."
  mechanism: "Discipline around reachability: every prerequisite is provided in the reader's context, and the text never presupposes context that the reader does not hold."
  leitwort: reachability
  neighbours:
    - communication-principle-define-terminology-before-use
    - communication-principle-keep-context-in-view
    - communication-principle-order-for-incremental-parsing
    - communication-principle-single-train-of-thought
    - communication-principle-preserve-original-wording
    - communication-principle-structure-instructions-imperatively
    - communication-principle-provide-evidence
    - communication-principle-eliminate-metadiscourse
    - principle-single-source-of-truth
    - principle-guard-the-context-window
---

# Make your referents reachable

An anchored referent keeps the reader in the text; an unreachable one sends them out of it. Every reach outside the text is a debt the sentence settles where it was incurred: state what you found, or name where the reader can find it.

**The two words.** The *referent* is what the sentence names. The *prerequisite* is what the reader needs in order to follow it. One relation: a referent is reachable when the reader can get at it from where they read.

**Before the anchor.** Which paths through the text need the material decides whether a link is the answer. Where every path needs it, state it beside the part that needs it: [`communication-principle-keep-context-in-view`](../communication-principle-keep-context-in-view/SKILL.md) owns the distance, and [`principle-guard-the-context-window`](../principle-guard-the-context-window/SKILL.md) keeps what every pass reads inline. Where only some paths need it, state it once where it belongs and point at it: [`principle-single-source-of-truth`](../principle-single-source-of-truth/SKILL.md) owns the one statement, and this principle owns the pointer. Where no path needs it, cut it: [`communication-principle-eliminate-metadiscourse`](../communication-principle-eliminate-metadiscourse/SKILL.md) deletes the sentence whole.

**The pattern.** Three anchors, chosen by where the reader reads. State it on the page, link what that reader can open, or name it where they cannot, and say what to do instead.

| Instead of | Write |
|---|---|
| "Implemented option 3 from the chat" | "Refactor auth to use JWT tokens" |
| "option B of the three" | the chosen behaviour, named, with the rejected alternatives stated |
| a bare commit hash, record name or session id | the fact, or one durable link to the record |
| "we first chose X, then switched to Y" | the current state, with X in an alternatives section |
| an absolute scratchpad or run path | a relative path or an environment variable |
| a link to a path only the writing tree holds | the target's name, or the shipped skill that states the rule |
| a pointer the reader's copy cannot reach | the name, and what the reader does when the target is absent |

**The pointer's text.** A pointer tells the reader that material exists, and why they would go and get it. Its words, not its target, decide whether they do: a must-have behind a weak pointer opens in one run and not the next, and nothing reports the miss.

- **Name the material and the condition for reaching it.** The condition has to be something the reader can see where they are reading: the step that just ended, the term not yet defined, the file the sentence names. "Context is missing" names nothing they can see, so it fires only once the text has already failed them. One clause per situation, the clause that fires first coming first; two names for one situation are one situation written twice.
- **Say what going there gets them.** "See my earlier note" gives the writer's reason, not the reader's. Where a list is enumerated and its heading names the reason, each item inherits it.
- **Point at the target that outlives the sentence.** The record that is kept, not the working record that merely evidences it: a transient target is retired, and the link dies with it.
- **Write words that say where the link goes.** The page title or a short description, never "click here", and prefer a sentence of context on the page over a link off it.

Weak: "See `make-your-referents-reachable` if context is missing." Too vague: "context is missing" is hard to spot until comprehension fails. Stronger: "When a sentence names a referent, prerequisite or external target the passage has not established, make it reachable: supply it, link what the reader can open, or name where it is." Observable at the moment the referent appears.

**Where the session is the subject.** A session log or a meeting record narrates one session, because that session is its subject. Even there, a referent into the chat carries its reach, because the chat is not shipped with the record.

**Where the editor is the reader.** A skill, a prompt, or either `AGENTS.md` file is read by an agent that has never seen an earlier version of the file. A clause that rebuts a sentence the file no longer contains points at nothing: name the rule as it now reads, and put the comparison in the record, which has the edit as its subject.

**Why.** The cost is avoidable, and the fork is what makes it worth avoiding.

- The reader meets a prerequisite they do not hold and cannot reach.
- So they cannot understand what the text says.
- And the gap does not announce itself: the statement stands unanchored, and the meaning settles wrongly and confidently.
- If the reader notices, they ask, or they search: a distraction that introduces unnecessary context load.
- If the reader does not notice, the gap compounds: the misreading becomes the base for everything after it, and it is worse where the gap is unrecoverable.
- Either way the writer could have structured the text so the gap never opened, and paid nothing for it: one clause, or one pointer.

**Fires on.** A name the writer took from outside the text: a label the chat defined, a term in the context window, an earlier version's wording, a path, or a pointer whose target the reader's copy may not carry.

**What it does not cover.**

- **A sentence that names only what not to do, leaving the permitted act unsaid.** [`communication-principle-structure-instructions-imperatively`](../communication-principle-structure-instructions-imperatively/SKILL.md) names the act it replaces.
- **Where a referent sits relative to what needs it.** [`communication-principle-keep-context-in-view`](../communication-principle-keep-context-in-view/SKILL.md) puts it beside what needs it.
- **The order phrases arrive in.** [`communication-principle-order-for-incremental-parsing`](../communication-principle-order-for-incremental-parsing/SKILL.md) orders them for incremental parsing.
- **Whether the sentence earns its place at all.** [`communication-principle-eliminate-metadiscourse`](../communication-principle-eliminate-metadiscourse/SKILL.md) deletes it whole.
- **Which artifact carries the evidence.** [`communication-principle-provide-evidence`](../communication-principle-provide-evidence/SKILL.md) hands over the template, the command or the output.
- **Whether the wording is the author's own, and the current reading is a change to it.** [`communication-principle-preserve-original-wording`](../communication-principle-preserve-original-wording/SKILL.md) raises it as a disagreement.

**The family.** This is one of the `context disclosure` principles. It shares the `correct disclosure` term with `define-terminology-before-use` and `provide-evidence`, and its remedy is the anchor.

**The test.** Ask three questions of the sentence.

1. Where did I get this name? If from outside the text, it needs an anchor.
2. Which anchor can the reader use from where they read? State it, link a target they can open, or name it.
3. Would the reader have to ask, search or guess? If yes, the anchor is missing.
