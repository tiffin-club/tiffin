export interface ReleaseRun { head_sha: string; head_branch: string; display_title: string; conclusion: string | null; status: string }
export interface NamedIo { onMain(sha: string): boolean; runs(sha: string): Promise<ReleaseRun[]> }
export function refused(commit: string, io: NamedIo): Promise<string | null>;
