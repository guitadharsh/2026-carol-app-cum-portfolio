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

const SnowFall = ({ readingSong = false }: { readingSong?: boolean }) => (
  <div aria-hidden="true" className={`pointer-events-none fixed inset-0 z-[55] overflow-hidden ${readingSong ? "carol-snow-reading" : ""}`}>
    {flakes.map((flake, index) => (
      <span key={index} className="carol-snowflake" style={{ left: flake.left, animationDelay: flake.delay, animationDuration: flake.duration, fontSize: flake.size }}>❄</span>
    ))}
    {poppers.map((popper, index) => (
      <span key={`popper-${index}`} className="carol-popper" style={{ left: popper.left, animationDelay: popper.delay, animationDuration: popper.duration, backgroundColor: `hsl(${popper.hue} 85% 55%)`, transform: `rotate(${popper.rotation})` }} />
    ))}
  </div>
);

export default SnowFall
