---
name: communication-principle-keep-context-in-view
description: "Apply when a caveat sits away from its rule, a step refers back to the reader's place, or a part arrives before the part it depends on: put it beside what it needs. Anything not on screen is forgotten."
metadata:
  intent: "Write as if the reader's contextual memory is limited."
  mechanism: "Proximity by colocation: co-locate the relevant information with the part that needs it."
  leitwort: colocation
  neighbours:
    - communication-principle-define-terminology-before-use
    - communication-principle-make-your-referents-reachable
    - communication-principle-order-for-incremental-parsing
    - communication-principle-single-train-of-thought
    - communication-principle-eliminate-metadiscourse
    - principle-single-source-of-truth
---

# Write for a small working memory

**Working memory is small.** Anything not on screen is forgotten. Put what the reader needs beside the part that needs it.

- When you write a caveat, put it beside the rule it qualifies.
- When you refer to the reader's place in a procedure, restate it.
- When parts have an order the reader needs, use it: definition, rule, caveat.
- When the caveat is in a second document, put it beside the rule it qualifies.

**Why.** When a part sits away from what it needs, the text carries extraneous load: the reader spends working memory on the text rather than the meaning, holding the rule while reading its caveat or reanalysing the rule once the caveat arrives. Put the part beside what it needs, and the memory goes to the meaning: the reader parses each part once.

**Where another rule wins.** This rule governs where a part sits relative to what it needs, across the text; the sentence's structure is another rule's.

- **Clause order and reanalysis:** `order-for-incremental-parsing` attaches each phrase to the structure already built, within one sentence, including the pinning of "only" and "not".
- **Undefined terms:** `define-terminology-before-use` introduces a term's meaning before its first use.
- **A second subject in a section:** `single-train-of-thought` keeps one line of reasoning.
- **A caveat whose statement belongs to another document:** a copy beside the rule here makes two statements of one caveat, so `principle-single-source-of-truth` keeps it where it belongs and this document points there.
- **Unreachable or external references:** `make-your-referents-reachable` anchors a referent the reader cannot get at.
- **A second copy:** `single-source-of-truth` keeps one authoritative statement.
- **A wind-up before the point:** `eliminate-metadiscourse` cuts the prose about the text.

**The test.** At each part, ask what the reader must still hold. If the answer is earlier text, the part is apart from what it needs.

Source: the i-have-adhd skill (ayghri, MIT) for the limited-working-memory premise and the restate-state rule; the record is `.agents/registry/citations/i-have-adhd.json`.
