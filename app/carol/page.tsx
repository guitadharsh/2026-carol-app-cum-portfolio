"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { songs as allSongs } from "@/lib/songs";
import { motion, AnimatePresence } from "framer-motion";

export default function SongIndexPage() {
  const [songs, setSongs] = useState(allSongs);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const cachedRaw = localStorage.getItem("songs-cache");

    if (cachedRaw) {
      try {
        const cached = JSON.parse(cachedRaw);
        const isSameLength = cached.length === allSongs.length;
        const isSameContent =
          JSON.stringify(cached.map((s: any) => s.slug)) ===
          JSON.stringify(allSongs.map((s) => s.slug));
        if (isSameLength && isSameContent) {
          setSongs(cached);
          return;
        }
      } catch {}
    }

    localStorage.setItem("songs-cache", JSON.stringify(allSongs));
    setSongs(allSongs);
  }, []);

  const normalizedQuery = query.toLowerCase().replace(/\s+/g, "-");

  const filteredSongs = songs.filter(
    (s) =>
      s.title.toLowerCase().includes(query.toLowerCase()) ||
      s.slug.toLowerCase().includes(normalizedQuery)
  );

  return (
    <main className="min-h-screen px-4 pb-24 max-w-2xl mx-auto">
      
      {/* Sticky Header */}
      <div className="sticky top-0 z-40 backdrop-blur-xl bg-background/85 border-b border-border pt-5 pb-4 px-2 sm:px-0">
        <p className="text-xs uppercase tracking-[0.26em] text-primary font-semibold text-center mb-2">Seasonal collection</p>
        <h1 className="text-3xl sm:text-4xl font-serif font-medium mb-5 text-center text-foreground tracking-tight">
          Carol Songbook
        </h1>

        <input
          placeholder="Search songs…"
          className="w-full p-3.5 rounded-2xl border border-input shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-card text-foreground text-base sm:text-lg placeholder:text-muted-foreground"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {/* Song List */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <AnimatePresence mode="popLayout">
          {filteredSongs.map((song) => (
            <motion.div
              key={song.slug}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              layout
            >
              <motion.div
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 300 }}
              >
                <Link
                  href={`/carol/${song.slug}`}
                  className="block h-full p-5 rounded-2xl border border-border bg-card/90 shadow-sm hover:shadow-lg hover:border-primary/40 hover:-translate-y-0.5 transition-all duration-200 text-center"
                >
                <p lang="ml" className="font-malayalam font-medium text-foreground text-lg leading-relaxed">
                    {song.title}
                  </p>
                </Link>
              </motion.div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Empty State */}
        {filteredSongs.length === 0 && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center text-muted-foreground mt-12 text-lg"
          >
            No songs found 😕
          </motion.p>
        )}
      </div>
      </main>
  );
}