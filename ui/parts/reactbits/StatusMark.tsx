// React Bits, Status Mark, MIT + Commons Clause. https://reactbits.dev/r/StatusMark-TS-CSS.json
// Changed: CSS only, our ring and colours. Dashed = waiting, turning = running, tick = done, cross = failed.
export type Status = "pending" | "running" | "done" | "failed";
const TEXT: Record<Status, string> = { pending: "Not started", running: "In progress", done: "Done", failed: "Failed" };
export const StatusMark = ({ status, size = 24 }: { status: Status; size?: number }) => <svg className="status-mark" data-status={status} viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={TEXT[status]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
  <circle className="sm-ring" cx="12" cy="12" r="9" pathLength="100" /><path className="sm-check" d="M7.5 12.25 10.5 15.25 16.75 8.75" pathLength="1" /><path className="sm-cross" d="M8.5 8.5 15.5 15.5M15.5 8.5 8.5 15.5" pathLength="1" /></svg>;
