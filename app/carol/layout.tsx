import type { ReactNode } from "react";
import { CarolSongbookProvider } from "@/components/carol/CarolSongbookProvider";

export default function CarolLayout({ children }: { children: ReactNode }) {
  return <CarolSongbookProvider>{children}</CarolSongbookProvider>;
}
