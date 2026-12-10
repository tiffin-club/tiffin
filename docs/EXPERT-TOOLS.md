# The curator takes the expert's stance, then finds the tools

Status: proposal, no code yet. One task, one PR when built.

## The idea (owner 12-10)

The order is identity first, tools second. The curator does not start from "which api exists". For a subject it starts
from *who it is for this subject*: the expert who would be asked (for books, an accountant; for a league, a
statistician). From that stance it asks what such a person opens to do the work, and only then finds the api, feed or
mcp that gives it. The stance is also what the person hears: the curator talks like someone who knows the field, so
the person can answer in the field's own words. This is the curator's identity (CONTEXT.md **Curator**), not a second
agent and not a persona on top of it.

## Where it sits

- **Curator** (the identity): the concierge curator already "talks about the field, not the store" (`model/talk.ts`).
  The stance is that same move, made explicit: it names the expert it is being for this subject.
- **Scout** (the lookup before a page is made, `src/model/family.ts`): today it finds pages that show the subject.
  It takes the stance as its first question: what does this expert use, name it, then find what stands for it. It
  stays a lookup and never writes the page.
- **Source** (what it finds): api, feed and mcp, proven by one read before they are agreed. Unchanged.

## Steps

1. **Stance.** From the subject (and what the person likes), the curator names the expert it is being, in one line,
   and what that expert works with: their own software and instruments, then the data they read. Example for
   accounting: ledger and tax software, exchange rates, the tax authority's notices.
2. **Tools of the profession.** The software itself cannot be run by tiffin. Where it exposes a public api or an mcp,
   that is a Source. Where it needs the person's own login or only runs on their machine, it is *named* to the person
   and to the agents as material ("a bookkeeper would check this in their ledger") and never called. Calling it for
   the person is a connector decision, per person with consent, and a separate task.
3. **Stand-ins.** For each tool the expert uses, the scout looks for the public api, feed or mcp that gives the
   same facts. Each is read once by the source rules; a made-up address never reaches the contract.
4. **Hand over.** The proven Sources and the named tools go to the maker, desk writer and keeper as material. They do
   not become model tools: a model call keeps web search as its only tool, so an answer still cannot act
   (`src/safety/outside.ts`).
5. **Say it to the person.** The curator tells them in the talk, in the field's words, what it will watch and why, so
   they can correct it ("my accountant also checks X").

## Not in this task

- Whether a subject earns its own **Character** contract (what its pages must hold). Separate task.
- Running the person's own software for them.

## Decided

- **How many:** at most three proven Sources and three named tools per tiffin, one constant. More is noise in the material.
- **Where kept:** on the tiffin, beside `sources`. Found again each time would cost more and change the keeper's contract daily.
- **The stance:** one line kept on the tiffin, so the talk, maker, writer and keeper speak with one voice. When the person corrects it in the talk, that line changes.

All three are easy to reverse.

## Check, when built

Failing test first on the source rules (a made-up expert tool is refused) and on the handover (named tools reach the
material and are never called), a fake-model replay of the scout, then staging. One live model run, once.
