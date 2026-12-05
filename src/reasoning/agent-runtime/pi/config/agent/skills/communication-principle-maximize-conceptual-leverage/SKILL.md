---
name: communication-principle-maximize-conceptual-leverage
description: "Apply when a skill or a document needs one word the reader thinks with. Choose the leitwort, define it once, and write the text around it instead of the weaker terms a writer reaches for by default."
metadata:
  intent: "Choosing precise, descriptive domain terms, so that communication is as concise and dense and stripped-down as possible."
  mechanism: "The best leading words are terms already prominent within a domain's problem language; prefer terms already common in the corpus."
  leitwort: leitwort
  neighbours:
    - communication-principle-define-terminology-before-use
    - communication-principle-eliminate-metadiscourse
    - communication-principle-single-train-of-thought
---

# Maximize conceptual leverage

Use this skill to choose a leitwort: a dense term that invokes a compact concept the reader already holds. A leitwort carries the most distinction for the least reader effort.

**The pattern.** Choose one leitwort for the concept the text is about, define it once, then write each sentence around it. When a phrase carries the same distinction, use the leitwort. When a phrase carries a distinction the leitwort does not, add the distinction to the definition rather than repeating it beside the word.

| Instead of | Give |
|---|---|
| a plainer word that drops the distinction the reader needs | the leitwort, defined once |
| a phrase that spells the concept out | the leitwort |
| a synonym that renames the concept | the leitwort, one word for one concept |
| a metaphor standing in for the mechanism | the mechanism, or the leitwort that names it |
| a hedge, an ornate verb, a condition struck for smoothness | the claim with the distinction it needs |
| a metaphor for a concept that already has a name ("rides along", "a dial worth turning") | that name |

**Why.** A reader holds a concept, not a sentence. The leitwort invokes the concept each time it appears, so the text spends one token where a phrase would spend a dozen, and the reader reaches for the same meaning every time.

**Choosing it.** Draw the leitwort from the domain the text works in, and prefer a word the reader already holds. A coined word recruits no prior; it costs the definition and returns nothing. **Take one word.** Use a phrase only where no word carries the distinction.

**Placing it.** Define the leitwort clearly in the body, anchor the body around it, and repeat it in the description. Record it as `metadata: leitwort:` in the frontmatter. It anchors twice: in the body, where the agent reaches for the same behaviour each time the word appears, and in the description, where the word triggers the skill.

Set it only where the body already teaches the word, because a candidate the body never says is a flavour word and a defence written after the choice cannot fail.

**Fires on.** A skill or a document that needs a word the reader thinks with, and a draft that spells the concept out in phrases.

**What it does not cover.**

- **Whether a sentence stays at all.** [`communication-principle-eliminate-metadiscourse`](../communication-principle-eliminate-metadiscourse/SKILL.md) deletes it whole.

Which claim to make: the principle of the domain in hand.

**The test.** Read the text. Is there one word the reader will carry away? Does each sentence use it, or add to its definition? A text with two words for one concept, or a concept spelled out in phrases where a single word would carry it, has not anchored.

New and changed prose in this corpus meets ASD-STE100, and this skill states the rules that meet it. A phrase dictionary is a source for wording, and these rules live here.

A term the reader may not hold is defined at first use, per [`communication-principle-define-terminology-before-use`](../communication-principle-define-terminology-before-use/SKILL.md).
