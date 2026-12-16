"use client";

const SantaDance = () => {
  return (
    <div
      className="pointer-events-none fixed bottom-0 right-[12vw] z-50 sm:right-4"
    >
      <img
        src="/assets/video/santa.gif"
        alt="Dancing Santa"
        width={280}
        height={280}
        draggable={false}
        className="carol-santa-dance select-none drop-shadow-lg"
      />
    </div>
  );
};

export default SantaDance;
