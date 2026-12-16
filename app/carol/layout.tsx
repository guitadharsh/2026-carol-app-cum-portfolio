import type { ReactNode } from "react";
import { CarolSongbookProvider } from "@/components/carol/CarolSongbookProvider";
import CarolChristmasEffects from "@/components/carol/CarolChristmasEffects";

export const dynamic = "force-dynamic";

export default function CarolLayout({ children }: { children: ReactNode }) {
  return (
    <CarolSongbookProvider>
      {children}
      <CarolChristmasEffects />
    </CarolSongbookProvider>
  );
}
