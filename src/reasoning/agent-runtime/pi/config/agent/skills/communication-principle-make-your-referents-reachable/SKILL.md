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
---

# Make your referents reachable

An anchored referent keeps the reader in the text; an unreachable one sends them out of it. Every reach outside the text is a debt the sentence settles where it was incurred: state what you found, or name where the reader can find it.

**The two words.** The *referent* is what the sentence names. The *prerequisite* is what the reader needs in order to follow it. One relation: a referent is reachable when the reader can get at it from where they read.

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
| "do not use an em-dash" | the permitted form, "a space-separated hyphen" |

**The pointer's text.** Link with words that say where the link goes: the page title or a short description. Never "click here". Prefer a sentence of context on the page over a link off it. Which of a project's documents fall in each class, and where a handoff link belongs, belongs to that project's reference convention, where the project states one.

**Where the session is the subject.** A session log or a meeting record narrates one session, because that session is its subject. Even there, a referent into the chat carries its reach, because the chat is not shipped with the record.

**Where the editor is the reader.** A skill, a prompt, or either `AGENTS.md` file is read by an agent that has never seen an earlier version of the file. A clause that rebuts a sentence the file no longer contains points at nothing: name the rule as it now reads, and put the comparison in the record, which has the edit as its subject.

**Where the sentence names only the prohibition.** A prohibition alone leaves the reader to invent the permitted form, which is a referent the text never supplies. Name the action and write the form.

**Why.** The cost is avoidable, and the fork is what makes it worth avoiding.

- The reader meets a prerequisite they do not hold and cannot reach.
- So they cannot understand what the text says.
- And the gap does not announce itself: the statement stands unanchored, and the meaning settles wrongly and confidently.
- If the reader notices, they ask, or they search: a distraction that introduces unnecessary context load.
- If the reader does not notice, the gap compounds: the misreading becomes the base for everything after it, and it is worse where the gap is unrecoverable.
- Either way the writer could have structured the text so the gap never opened, and paid nothing for it: one clause, or one pointer.

**Fires on.** A name the writer took from outside the text: a label the chat defined, a term in the context window, an earlier version's wording, a path, or a pointer whose target the reader's copy may not carry.

**What it does not cover.** Where a referent sits relative to what needs it: [`communication-principle-keep-context-in-view`](../communication-principle-keep-context-in-view/SKILL.md). The order phrases arrive in: [`communication-principle-order-for-incremental-parsing`](../communication-principle-order-for-incremental-parsing/SKILL.md). Whether the sentence earns its place at all: [`communication-principle-eliminate-metadiscourse`](../communication-principle-eliminate-metadiscourse/SKILL.md). Which artifact carries the evidence: [`communication-principle-provide-evidence`](../communication-principle-provide-evidence/SKILL.md).

**The family.** This is one of the `context disclosure` principles. It shares the `correct disclosure` term with `define-terminology-before-use` and `provide-evidence`, and its remedy is the anchor.

**The test.** Ask three questions of the sentence.

1. Where did I get this name? If from outside the text, it needs an anchor.
2. Which anchor can the reader use from where they read? State it, link a target they can open, or name it.
3. Would the reader have to ask, search or guess? If yes, the anchor is missing.
