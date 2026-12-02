"use client";

import { useEffect, useState } from "react";
import { songs as staticSongs } from "@/lib/songs";

interface SongPart {
  type: string;
  text: string | string[]
}

export interface Song {
  slug: string;
  title: string;
  parts: SongPart[];
}

export default function SongPage({ params }: { params: Promise<{ slug: string }> }) {
  const [song, setSong] = useState<Song | null>(null);

  useEffect(() => {
    async function loadSong() {
      const awaitedParams = await params;
      const slug = awaitedParams.slug;

      // Get cached songs
      const cached = localStorage.getItem("songs-cache");
      let songList: Song[] = staticSongs;

      if (cached) {
        try {
          songList = JSON.parse(cached);
        } catch {
          localStorage.setItem("songs-cache", JSON.stringify(staticSongs));
        }
      } else {
        localStorage.setItem("songs-cache", JSON.stringify(staticSongs));
      }

      // Find song
      const found = songList.find((s) => s.slug === slug) || null;
      setSong(found);
    }

    loadSong();
  }, [params]); // params is a promise—React will not rerun until the promise ref changes

  if (!song) return <p className="p-6 text-center">Loading…</p>;

  return (
    <main className="min-h-screen px-4 py-10 max-w-2xl mx-auto">
      <h1 lang="ml" className="font-malayalam text-3xl sm:text-4xl font-semibold mb-8 text-center leading-tight text-foreground">
        {song.title}
      </h1>

      <div className="space-y-8">
        {song.parts.map((part, index) => (
          <section key={index} className="bg-card/90 border border-border p-5 sm:p-7 rounded-2xl shadow-sm">
            <h3 className="text-sm uppercase tracking-[0.18em] font-semibold text-primary mb-4">
              {part.type === "chorus" ? "Chorus" : `Stanza ${index + 1}`}
            </h3>

            <pre lang="ml" className="font-malayalam whitespace-pre-wrap text-lg sm:text-xl leading-[2.1] text-foreground/90">
              {part.text}
            </pre>
          </section>
        ))}
      </div>
      </main>
  );
}
