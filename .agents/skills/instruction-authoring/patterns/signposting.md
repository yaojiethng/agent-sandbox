# Make the name and the description a signpost

A skill's name and description decide whether it is invoked: they are the only words an agent holds before it opens the body. A link to a skill is read by an agent that already holds the name, so the sentence beside it decides whether the agent follows it. A skill is written to be used, and its name and description are what get it used: a skill nothing reaches costs its upkeep and prevents nothing.

**The name.** The name is the shortest true summary of the description. It states the judgement or the defect the skill prevents, in the word the domain already holds, and stays at five words or fewer.

Name the act, not the quality. `proximity` names a quality; `keep a subject near` names the act.

Three readers meet the name: the agent, which sees it advertised beside the description; the operator, who recalls it when the work calls for it; and another document, which cites it. The last makes the name the skill's public handle.

Do not name how the skill is built. A build phrase spends the name on words nobody searches for.

A name another skill already holds does not load, because the first skill discovered keeps it. A name that understates the skill is not recalled; one that overstates it is recalled for the wrong situation.

A rename reaches every document that cites the name, so a rename carries a list of files to change.

**The scheme this repository suggests.** Nothing checks a name. A principle follows `[<domain>-]principle-<judgement>`: a bare `principle-` where the judgement holds for any agentic work, and a domain prefix where it is confined to one (`communication-principle-make-your-referents-reachable`, `bash-coding-principle-<judgement>` for language-specific work). The scheme shadows `pstack`'s, so a name states the class and never the provenance; the skill's maintenance record states where it came from. Every other skill follows `<verb-noun>`, so `/<action>` reads to the operator as "do <action>", the shape `node run <action>` already holds. A mode keeps the `-mode` suffix.

**The description.** The description is the pointer, and its job is to be matched against the work in hand. Name the situations that call for the skill, one situation per branch, in its first words, and do not repeat what the body carries. Two phrases for one situation spend the space twice.

It names the act the writer is performing at the moment the situation arises: introducing a referent, a shorthand, a pronoun or a term, or pointing at a file, a section or another location. That is what the writer can observe while the sentence is being written. A condition the agent can settle only by inspecting the whole document, or another file, has no such moment: "never supplies X anywhere in the text" is a test the rule applies once the text exists, so a description built on it never fires.

A skill only the operator invokes is read from the operator's list, so its description uses the words that operator searches with. A router skill names the other skills and when to reach for each, for when the operator-invoked set outgrows one list.

**The link.** Signposting comes into play when linking to a skill. We are presumably dispatching to the skill for something, so the link should, if a description is provided, provide an adequate description: it must tell the agent why to go there and what situation hands off to it, not just name the destination.

- **Observable handoff condition.** State the concrete situation at the point of writing or editing that passes control to the linked skill (e.g., "when a sentence introduces an external file or unstated setup"), rather than an abstract goal or a post-hoc condition the agent cannot see mid-sentence.
- **Clear division of labor.** Clarify what the current skill handles versus what the linked skill takes over, so the agent doesn't either duplicate logic or miss a step.
- **Specific action or check.** Pair the link with the concrete check or transformation the target skill performs, so the agent knows what "following the link" actually entails.
- **No circular or redundant routing.** Link only when the target skill adds a distinct check or mechanism; if two skills govern the same judgment, merging or keeping the boundary sharp avoids split-brain behavior.

For principle skills, lead from the obligation that the skill provides.

Weak: "See `anchor-what-you-reach-for` if context is missing." Too vague: "context is missing" is hard to spot until comprehension fails. Stronger: "When a sentence names a referent, prerequisite, or external target not yet established in the passage, apply `anchor-what-you-reach-for` to supply or link it." Observable at the moment the referent or pointer appears.

Whether the target is a link or a name, where the handoff sits, and what purpose a link states, is the `linking` convention's.

**The signpost.** A skill's name and description are its signpost: the only words an agent holds before it loads the body. It is never a sentence in the prose that announces where the text is going, which is metadiscourse, and never a heading, which is structure. `eliminate-metadiscourse` at `$AGENT_HOME/agent/skills/communication-principle-eliminate-metadiscourse/SKILL.md` removes the first, and the outline carries the second. Use `communication-principle-maximize-conceptual-leverage` at `$AGENT_HOME/agent/skills/communication-principle-maximize-conceptual-leverage/SKILL.md` to choose the leading word and record it as `metadata: leitwort:`.

Use the leading word in the name, the description and the body. It steers the agent toward the domain of the problem. Derive the signpost from the leading word, and prefer search terms that describe a situation where the skill is useful.

**What this pattern does not cover.** The choice of leading word. What the skill does once it is loaded, and how its body is written.

**The test.** Read the name and the description. Do they summarize the skill's purpose? For each situation the skill serves, do the description's first words name it, and does no second phrase name the same one? Is this description ever matched: would an agent doing the work see what the first words name, without reading the whole document or another file? Cut anything that would not match an invocation query.
