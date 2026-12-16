const SantaDance = () => (
  <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] h-44 overflow-hidden">
    <div className="carol-santa-walk">
      <img
        src="/assets/video/santa.gif"
        alt=""
        width={220}
        height={186}
        draggable={false}
        className="carol-santa-gif select-none drop-shadow-lg"
      />
    </div>
  </div>
);

export default SantaDance;
