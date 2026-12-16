"use client";

import { useEffect, useState } from "react";
import SnowFall from "@/components/snow-fall/SnowFall";
import SantaDance from "@/components/santa-dance/SantaDance";

export default function CarolChristmasEffects() {
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    const toggle = () => setEnabled((current) => !current);
    window.addEventListener("carol-toggle-christmas", toggle);
    return () => window.removeEventListener("carol-toggle-christmas", toggle);
  }, []);
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[55] transition-opacity duration-700 ease-in-out ${enabled ? "opacity-100" : "opacity-0"}`}
    >
      <div className="pointer-events-none absolute inset-0">
        <SnowFall />
        <SantaDance />
      </div>
    </div>
  );
}

