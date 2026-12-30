// Magic UI, Animated Beam, MIT. https://magicui.design/docs/components/animated-beam
// Changed: plain SVG and CSS between two fixed ends, our colours, moves only while something is on its way.
export const AnimatedBeam = ({ moving, back = false }: { moving: boolean; back?: boolean }) => <svg className="flow" data-moving={moving} data-back={back} viewBox="0 0 200 24" preserveAspectRatio="none" fill="none" aria-hidden="true">
  <path d="M2 12Q100 2 198 12" stroke="var(--line)" strokeWidth="2" vectorEffect="non-scaling-stroke" /><path className="flow-light" d="M2 12Q100 2 198 12" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" pathLength="100" /></svg>;
