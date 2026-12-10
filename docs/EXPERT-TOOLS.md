# Expert tools: find them before the agent works

Status: proposal, no code yet. One task, one PR when built.

## The idea

An in-app agent (talk, maker, desk editor and writer, keeper) works better when, before it works, tiffin has found the
tools an expert in the subject uses. Today every agent gets the same instructions whatever the subject, and the only
tool a model call has is web search. The one place tiffin finds things for a subject is source acquisition
(`app-shell/src/track/sources.ts`: api, feed, mcp, page), and it is proven by one read before it is agreed.

## Two meanings of "expert's tool"

| | Narrow | Broad |
|---|---|---|
| What | The software the profession itself uses (an accountant's ledger and tax software, a designer's design tool) | The data an expert reads to do the work: an api, a feed, an mcp tool |
| Example | Accounting package, tax filing service | Exchange rates api, a regulator's feed, a standards body's mcp |
| Reachable by tiffin's agents | Only where it exposes a public api or an mcp. Desktop software cannot be run | Yes, already: it is a Source |
| Privacy | Usually behind the person's own login: private, so it cannot sit in a tiffin's contract (read by every agent that keeps it) | Public https address, no key in it |

## Proposed decisions (to grill)

1. **Find tools by subject, before making.** A scout step names what an expert of this subject reads and uses, on the
   cheap model family (tier `scout`).
2. **Prove before agreeing.** Each candidate is read once by the existing source rules. A made-up address never reaches
   the contract.
3. **Broad meaning first.** api, feed and mcp are Sources and work with no new safety design.
4. **Narrow meaning, in two parts.**
   - Software that exposes a public api or mcp: a Source like any other.
   - Software that needs the person's account or only runs on their machine: not a Source. tiffin records it as
     *named* (what an expert would open, why), shown to the person and to the agents as material, never called. Using
     it for the person is a connector decision (consent, per person), not part of this task.
5. **No new model tools.** A model call keeps web search as its only tool. What the scout finds reaches the maker and
   keeper as proven material, so an answer still cannot act (`src/safety/outside.ts`).
6. **The expert's way of working** (for an accountant: what is checked against what) is a character's contract, not
   a persona. CONTEXT.md avoids "persona". Whether a subject earns a new character is a separate task.

## Open questions

- Does the person see the named-only tools, or do only the agents? (Leaning: only where they could act on it.)
- How many tools per tiffin before the material is noise? (Leaning: at most three proven, three named.)
- Where is the scout's result kept: on the tiffin beside `sources`, or not at all and found again each time?

## Check, when built

Failing test first on the source rules (a made-up expert tool is refused), a fake-model replay of the scout, then
staging. One live model run, once.
