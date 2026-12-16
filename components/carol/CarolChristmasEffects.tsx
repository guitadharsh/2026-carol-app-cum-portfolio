"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import SnowFall from "@/components/snow-fall/SnowFall";
import SantaDance from "@/components/santa-dance/SantaDance";

export default function CarolChristmasEffects() {
  const [enabled, setEnabled] = useState(false);
  const [preferenceLoaded, setPreferenceLoaded] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    try {
      const savedPreference = window.localStorage.getItem("carol-christmas-effects");
      setEnabled(savedPreference === null ? true : savedPreference === "on");
    } catch {
      setEnabled(true);
    } finally {
      setPreferenceLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!preferenceLoaded) return;
    const toggle = () => {
      setEnabled((current) => {
        const next = !current;
        try {
          window.localStorage.setItem("carol-christmas-effects", next ? "on" : "off");
        } catch {
          // Keep the in-memory toggle working when storage is unavailable.
        }
        return next;
      });
    };
    window.addEventListener("carol-toggle-christmas", toggle);
    return () => window.removeEventListener("carol-toggle-christmas", toggle);
  }, [preferenceLoaded]);
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[55] transition-opacity duration-700 ease-in-out ${enabled && preferenceLoaded ? "opacity-100" : "opacity-0"}`}
    >
      <div className="pointer-events-none absolute inset-0">
        {enabled && <SnowFall key={pathname} readingSong={pathname !== "/carol"} />}
        {enabled && <SantaDance key={`santa-${pathname}`} />}
      </div>
    </div>
  );
}

