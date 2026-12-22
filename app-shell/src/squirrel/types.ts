/*
 * The squirrel's contracts (docs/phase4 spec §3-2-2): what an item, a decision and an issue look like on the wire. The
 * Worker decides nothing; it checks what an agent decided (decide.ts) and keeps the numbers (issues.ts).
 */
export type Category = 'A' | 'B' | 'C';
export type Intent = 'lead' | 'support' | 'archive' | 'noise' | 'edit_request' | 'question';
export type Kind = 'photo' | 'voice' | 'note' | 'doc';
export type IssueState = 'collecting' | 'drafted' | 'awaiting_approval' | 'approved' | 'generating' | 'ready' | 'held' | 'failed';

export interface SourceRef {
  kind: Kind;
  itemId: string;
  /** The number of the item in its issue. */
  number: number;
  /** The chip's words, at most 40 characters: "photo #03 · 20:41". */
  label: string;
  at: string;
  /** The exact words the claim rests on, at most 140 characters. */
  quote?: string;
  ts?: number;
  line?: number;
}

/** An item as an agent sees it: never its file's key or bytes. */
export interface InboxItem {
  id: string; kind: Kind; source: string;
  capturedAt: string; receivedAt: string; day: string;
  caption?: string; text?: string; path?: string; bytes?: number; sha256: string;
  status: 'new' | 'transcribing' | 'in_issue' | 'skipped' | 'held';
  issueId?: string; number?: number; error?: string;
}

export interface IntentDecision {
  itemId: string; intent: Intent; category: Category | null;
  reason: string; confidence: number;
  /** One line on a photo, at most 120 characters. */
  insight?: string;
  sourceRefs: SourceRef[];
}

export interface Draft {
  rev?: number;
  title: string; subtitle?: string;
  decisions: IntentDecision[];
  essay: { draft: string; lang: 'en' | 'ko' };
}

export interface Fault { code: string; says: string }
