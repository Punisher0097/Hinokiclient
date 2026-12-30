/** A small flower, as on the coins. */
export const Blossom = () => <svg viewBox="-20 -20 40 40" aria-hidden="true">{[0, 72, 144, 216, 288].map((a) => <path key={a} transform={`rotate(${a})`} d="M0-3C-9-7-9-15-4-18L0-15.5 4-18C9-15 9-7 0-3Z" fill="#ef7414" stroke="#a63f04" strokeWidth=".8" />)}<circle r="4.2" fill="#f2ac1f" /><circle cx="-1.3" cy="-1.3" r="1.3" fill="#fff" opacity=".8" /></svg>;
