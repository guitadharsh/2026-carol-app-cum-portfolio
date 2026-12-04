"use client";

import { LoaderCircle } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useCarolSongbook } from "@/components/carol/CarolSongbookProvider";

export default function CarolLiveTransition({
  songId,
  message = "Let's sing",
}: {
  songId: string;
  message?: string | null;
}) {
  const reduceMotion = useReducedMotion();
  const { songs } = useCarolSongbook();
  const songTitle = songs.find((song) => song.slug === songId)?.title ?? songId;

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
      className="fixed inset-0 z-[80] grid place-items-center bg-background/85 px-6 text-center backdrop-blur-sm"
    >
      <motion.div
        initial={reduceMotion ? false : { y: 8, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.22, ease: "easeOut" }}
        className="flex flex-col items-center gap-3"
      >
        <LoaderCircle
          className="h-8 w-8 animate-spin text-primary motion-reduce:animate-none"
          aria-hidden="true"
        />
        {message && (
          <p
            lang={message === "Let's sing" ? undefined : "ml"}
            className="text-sm font-medium text-muted-foreground"
          >
            {message}
          </p>
        )}
        <p lang="ml" className="font-malayalam text-xl font-semibold text-foreground">
          {songTitle}
        </p>
      </motion.div>
    </motion.div>
  );
}