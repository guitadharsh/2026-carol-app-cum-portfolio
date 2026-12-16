const flakes = Array.from({ length: 24 }, (_, index) => ({
  left: `${(index * 37) % 100}%`,
  delay: `${-((index * 7) % 18)}s`,
  duration: `${12 + ((index * 13) % 12)}s`,
  size: `${5 + (index % 5) * 2}px`,
}));
const poppers = Array.from({ length: 9 }, (_, index) => ({
  left: `${(index * 61 + 13) % 100}%`,
  delay: `${-((index * 11) % 24)}s`,
  duration: `${18 + ((index * 7) % 13)}s`,
  hue: (index * 47) % 360,
  rotation: `${(index * 53) % 180}deg`,
}));

const SnowFall = ({ animationKey = 0 }: { animationKey?: number }) => (
  <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[55] overflow-hidden">
    {flakes.map((flake, index) => (
      <span key={`${animationKey}-flake-${index}`} className="carol-snowflake" style={{ left: flake.left, animationDelay: flake.delay, animationDuration: flake.duration, fontSize: flake.size }} />
    ))}
    {poppers.map((popper, index) => (
      <span key={`${animationKey}-popper-${index}`} className="carol-popper" style={{ left: popper.left, animationDelay: popper.delay, animationDuration: popper.duration, backgroundColor: `hsl(${popper.hue} 85% 55%)`, rotate: popper.rotation }} />
    ))}
  </div>
);

export default SnowFall;
