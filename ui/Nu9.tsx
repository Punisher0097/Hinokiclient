import { SOURCES, watch } from "@/lib/nu9.ts";
const day = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const Link = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;

/** What the official sources say about the next upgrade. If their wording changes, this says so and guesses nothing. */
export async function Nu9() {
  const n = await watch(), changed = "The official text has changed. Please read the source.";
  return <section className="card watch"><h2>NU9 Watch</h2>
    <p className="lead">{n.plan ? "There is now an official plan for NU9. Read it at the source." : "No official plan and no activation height for NU9 yet."}</p>
    <dl className="facts">
      <div><dt>Newest upgrade on Zcash</dt><dd>{n.settled ?? changed}</dd></div>
      <div><dt>Plan for NU9</dt><dd>{n.plan ? "Published" : "Not published"}. <Link href={SOURCES.zips}>zcash/zips</Link></dd></div>
      <div><dt>Hinoki</dt><dd>{n.candidate && n.undecided ? "One of three leading candidates. No decision has been taken." : changed} <Link href={SOURCES.book}>zcash/pqzcash</Link></dd></div>
    </dl>
    <p className="note">Read from both sources on <time dateTime={n.at}>{day(n.at)} UTC</time>. This site looks again about once an hour.</p>
  </section>;
}
