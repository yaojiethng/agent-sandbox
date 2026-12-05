---
name: communication-principle-organize-by-diataxis
description: "Apply when adding to documentation or tidying it: name the Diataxis mode each language unit serves, tutorial, how-to, reference or explanation, then file it under that mode and link the seam, and move what serves another need."
metadata:
  intent: "Organizing documents and contents according to the Diataxis mode, not conflating the technical concerns."
  mechanism: "Name the Diataxis mode each language unit serves, then file it under that mode, link the seam, and move what serves another need."
  leitwort: diataxis
  neighbours:
    - principle-single-source-of-truth
    - communication-principle-eliminate-metadiscourse
---

# Organize documentation by mode

Every language unit of content, a span whose parts serve one central meaning, carries one Diataxis mode, and the mode is the need it serves in that place.

**The pattern.**

Two questions pick the mode. Does the content inform action or understanding, and does it serve learning or work?

| Mode | The need | The character |
|---|---|---|
| tutorial | learning by doing | a lesson that leads a beginner to a first success |
| how-to | doing a job | steps to a goal, with no teaching and no background |
| reference | looking something up | facts only, dry and complete, mirroring the artifact described |
| explanation | understanding why | one bounded topic, with its context and its alternatives |

The questions run on the language unit, not on the file. A language unit that answers two needs is two language units.

**Why.** One mode per language unit is what makes documentation findable. A reader arrives with one need, and a language unit that answers it lets them stop; a language unit that answers two makes each reader carry the other's content. The mode names the need, so the fit is checkable at any grain.

**The language unit.** A meaning unit (Graneheim and Lundman, 2004) may be a sentence, a paragraph, a section or a document. Language units compose into larger ones, and the same test applies at each grain.

**What it does not cover.**

- **Which copy of a subject owns it.** [`principle-single-source-of-truth`](../principle-single-source-of-truth/SKILL.md) decides which copy owns the statement.
- **Whether a language unit that serves its mode still carries prose about itself.** [`communication-principle-eliminate-metadiscourse`](../communication-principle-eliminate-metadiscourse/SKILL.md) deletes it.

**The test.** Name the language unit's central meaning and the need it serves. Name the mode that answers the need, then check that every part serves that one meaning. A part that serves another is its own language unit, and it belongs where its mode lives. Apply the test to one language unit at a time.
