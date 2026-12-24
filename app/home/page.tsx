"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { ArrowUpRight, Music } from "lucide-react";
import Link from "next/link";
import ResumeButton from "@/components/resume-button/ResumeButton";
import About from "@/app/about/page";
import ExperienceSection from "@/app/experience/page";
import Contact from "@/app/contact/page";

export default function Home() {
  return (
    <div className="relative flex flex-col items-center text-foreground">
      {/* 🖼 HERO SECTION */}
      <section
        id="home"
        className="
          flex flex-col md:flex-row items-center justify-center
          w-full px-4 sm:px-6 md:px-10 lg:px-16
          min-h-[100svh] py-4 pb-[4.5rem] md:py-14
          gap-5 sm:gap-7 md:gap-12 lg:gap-16
          max-w-6xl mx-auto
        "
      >
        {/* LEFT SIDE - Hero Image */}
        <motion.div
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1 }}
          className="w-[52%] max-w-[200px] sm:w-[280px] md:w-[340px] lg:w-[380px] flex flex-col items-center"
        >
          <div className="relative w-full aspect-[4/5] overflow-hidden rounded-[2rem] border border-white/80 bg-card shadow-[0_28px_80px_rgba(23,43,38,0.18)] ring-1 ring-foreground/5">
            <Image
              src="/assets/images/actor_5.png"
              alt="Adharsh D portrait"
              fill
              className="object-cover saturate-[0.88] contrast-[1.04]"
              priority
            />
          </div>
          <p className="mt-2 text-center font-serif italic leading-tight">
            <span className="block text-xs font-medium text-primary/80 sm:text-sm">Wishing you a</span>
            <span className="block text-xl font-semibold text-red-700 sm:text-2xl">Merry Christmas!</span>
          </p>
        </motion.div>

        {/* RIGHT SIDE - Text */}
        <motion.div
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1 }}
          className="
            w-full md:w-[48%]
            text-center md:text-left
            space-y-3 sm:space-y-4 md:space-y-5
            px-2 sm:px-0
          "
        >
          {/* Name + Subtitle Closer Together */}
          <div className="space-y-1 sm:space-y-1.5">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-card/80 px-4 py-2 text-xs font-semibold tracking-wide text-primary shadow-sm sm:text-sm">
              <span aria-hidden="true">✨</span> Happy New Year! Welcome to 2027 <span aria-hidden="true">🎉</span>
            </p>
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-serif font-medium text-foreground leading-[1.02] tracking-tight">
              Adharsh D
            </h1>
            <p className="text-lg sm:text-xl md:text-2xl font-medium text-primary font-sans tracking-tight">
              Software Engineer at ResMed
            </p>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base md:mx-0">
              Building thoughtful web experiences by day, following my soul through music every day.
            </p>
          </div>

          {/* Primary actions */}
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center md:justify-start">
            <ResumeButton />
            <Link
              href="/carol"
              className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-background/70 px-5 py-3 text-sm font-medium text-primary shadow-sm transition hover:border-primary/45 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Music className="h-4 w-4" aria-hidden="true" />
              Carol Songbook
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

        </motion.div>
      </section>
      <div className="w-full scroll-mt-6" id="about">
        <About />
      </div>
      <ExperienceSection />
      <Contact />
    </div>
  );
}
