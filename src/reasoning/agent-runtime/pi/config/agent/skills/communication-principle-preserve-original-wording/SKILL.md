---
name: communication-principle-preserve-original-wording
description: "Apply when you are about to edit a word in text the author wrote or approved: use the author's words, and raise a disagreement instead of changing anything else."
metadata:
  intent: "Alignment holds only while the wording both parties settled on stands: a reword changes the meaning, and neither side learns that it did."
  mechanism: "A diff against the author's text: the smallest edit that fixes the mistake, and a proposal, with evidence, for the disagreement."
  leitwort: fidelity
  neighbours:
    - principle-single-source-of-truth
    - communication-principle-make-your-referents-reachable
    - communication-principle-eliminate-metadiscourse
---

# Preserve the original wording

An edit is faithful to the author's wording: the meaning both parties settled on survives.

**Minor mistakes.** A typo, spelling, punctuation, broken grammar, broken markup, and the smallest reflow the correction needs. An edit fixes these in place.

**Why.** Two parties align when they describe the problem in the same words, and the operator's assumptions about the problem space live in the description they settled on.

- A reword changes the meaning of the text, even where it looks benign:
  - unwarranted hedging;
  - a lower information density;
  - an abstraction that over-generalises the claim;
  - a different terminology;
  - an emphasis the structure moves elsewhere.
- The next reader, perhaps a different session, reads the drift and silently incorporates it, while the operator assumes the original understanding holds.
- That is an assumption gap between two contexts, and nothing in the text marks it, so it goes uncaught on the next reread.
- The drift compounds, and nothing shows it until something breaks.

**The wording.** It stays as written. The author's reasons for a wording are not in the text, so a rewrite of that wording is made without them.

**Asked for by the author.** A section the editor proposed and the author accepted, and output the author asked to include, become the author's wording.

**Disagreements.** Everything that is not a minor mistake is a disagreement, a factual error included. A disagreement is raised, not applied:

1. Quote the clause as it stands.
2. State what the clause requires.
3. Show the evidence, as far as it exists: the fact, the source, the clause it conflicts with, or the reading it produces.
4. Show the edit beside the clause, marked as a proposal.
5. Wait for the review. The edit stands when the author accepts it.

A term that names another concept, a condition that does not match the case it covers, a misspelling inside a protected word, an ambiguity the editor can resolve and the author has not, and a clause the evidence contradicts are each a disagreement.

**The test.** The test measures fidelity: read the edit word by word against the author's text. The same words stand in the same order and the same structure, apart from the minor mistakes fixed. Where the wording differs, the author's phrasing goes back. If the edit reads more formal, more generic or more like generated text than the original, the author's phrasing goes back. A change to a quantifier, a modal, a negation, a connector, a term, an actor, a condition or an exception is a disagreement.

**What it does not cover.**

- **A statement that stands in two places.** Whether the copy or the original holds the wording: [`principle-single-source-of-truth`](../principle-single-source-of-truth/SKILL.md) decides which statement owns it.
- **A clause that answers a sentence the file no longer contains.** Keeping the author's words keeps the rebuttal: [`communication-principle-make-your-referents-reachable`](../communication-principle-make-your-referents-reachable/SKILL.md) names the rule as it now reads and puts the comparison in the record, and fidelity governs the wording that remains.
