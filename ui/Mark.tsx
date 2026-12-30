// The logo. A thin ring around it shows a state: none = ready, turning = working, green = done, red and broken = failed.
import type { Light } from "@/lib/light.ts";
const SAY = { open: "Ready", busy: "Working", closed: "Done", crack: "Failed" };
export const Mark = ({ size = 42, state = "open", label = false }: { size?: number; state?: Light; label?: boolean }) => <span className="mark" data-state={state} style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label ? SAY[state] : undefined} aria-hidden={!label}>
  <img src="/art/logo-s.webp" width={size} height={size} alt="" /><svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="22.5" pathLength="100" /></svg></span>;
