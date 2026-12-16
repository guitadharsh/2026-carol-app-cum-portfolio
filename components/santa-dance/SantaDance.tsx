"use client";
import Image from "next/image";
import santaGif from "@/public/assets/video/santa.gif";

const SantaDance = () => {
  return (
    <div
      className="pointer-events-none fixed bottom-20 right-2 z-50 sm:bottom-0 sm:right-4"
    >
      <Image
        src={santaGif}
        alt="Dancing Santa"
        width={240}
        height={240}
        unoptimized
        className="select-none drop-shadow-lg"
      />
    </div>
  );
};

export default SantaDance;
