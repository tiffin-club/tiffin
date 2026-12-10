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

1. **Stance.** From the subject (and what the person likes), the curator names the expert it is being, in one line.
2. **Essence of each tool.** For each thing that expert works with (their software, instruments, data), the curator asks
   a few short follow-ups, answered quickly in one pass, never a long deliberation:
   - What does it do for the expert? (its function, not its name)
   - Why does the work need that? What would the expert not be able to know or check without it?
   - If it were gone, would the expertise of the whole process suffer, or is it a convenience?
   - Can its function be had another way (a public api, feed or mcp that gives the same facts, or plain reasoning),
     or is it irreplaceable?
3. **Stand-ins by function.** For a function that matters, the scout looks for the api, feed or mcp that serves it.
   Each is read once by the source rules; a made-up address never reaches the contract.
4. **Say the gap.** A function that matters and has no stand-in (it needs the person's own login, or only exists in
   their software) is not named for its own sake. It is kept as a *gap*: what it would have told the expert, and why
   that is missed. The curator says it to the person plainly, so they know what tiffin cannot check for them and can
   bring it. Using the software for them is a connector decision with consent, a separate task.
5. **Hand over.** Proven Sources, the essence of each function and the gaps go to the maker, desk writer and keeper
   as material. They do not become model tools: a model call keeps web search as its only tool, so an answer still
   cannot act (`src/safety/outside.ts`).
6. **Say it to the person.** In the talk, in the field's words: what the curator will watch, why, and what it cannot
   see. The person corrects it ("my accountant also checks X").

## Not in this task

- Whether a subject earns its own **Character** contract (what its pages must hold). Separate task.
- Running the person's own software for them.

## Decided

- **How many:** at most three proven Sources and three gaps per tiffin, one constant. More is noise in the material.
- **Where kept:** on the tiffin, beside `sources`. Found again each time would cost more and change the keeper's contract daily.
- **The stance:** one line kept on the tiffin, so the talk, maker, writer and keeper speak with one voice. When the person corrects it in the talk, that line changes.

All three are easy to reverse.

## Check, when built

Failing test first on the source rules (a made-up expert tool is refused) and on the handover (named tools reach the
material and are never called), a fake-model replay of the scout, then staging. One live model run, once.

## Before and after

| | Before | After |
|---|---|---|
| What the agent asks first | Which sources exist for this subject | Who am I for this subject, and what does that expert rely on |
| Sources | Whatever the model names and the read proves | Chosen by the function an expert needs, each with a reason |
| What is missing | Silent: the page just lacks it | Said: a gap, with what it would have told the expert |
| The talk | Offers angles on the field | Also says what it will watch, why, and what it cannot see, in the field's words |
| Pages | Same depth whatever the subject | Held to what that expert would check; thin where a gap is, and says so |
| The person's part | Answers questions about taste | Corrects the expert's view ("my accountant also checks X") |

The largest change is the silent gap becoming a said gap: tiffin stops pretending to know what it cannot check.
