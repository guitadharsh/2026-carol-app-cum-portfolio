"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import ResumeButton from "@/components/resume-button/ResumeButton";

export default function Home() {
  return (
    <main className="relative min-h-screen flex flex-col justify-center items-center text-foreground overflow-hidden">
      {/* 🖼 HERO SECTION */}
      <section
        className="
          flex flex-col md:flex-row items-center justify-center
          w-full px-4 sm:px-6 md:px-10 lg:px-16
          py-8 sm:py-10 md:py-20 lg:py-24
          gap-6 sm:gap-8 md:gap-14 lg:gap-20
          max-w-6xl mx-auto
        "
      >
        {/* LEFT SIDE - Hero Image */}
        <motion.div
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1 }}
          className="w-[70%] sm:w-[320px] md:w-[380px] lg:w-[420px] flex justify-center md:justify-end"
        >
          <div className="relative w-full aspect-[4/5] overflow-hidden rounded-[2rem] border border-white/80 bg-card shadow-[0_28px_80px_rgba(23,43,38,0.18)] ring-1 ring-foreground/5">
            <Image
              src="/assets/images/actor-5.png"
              alt="Adharsh D portrait"
              fill
              className="object-cover saturate-[0.88] contrast-[1.04]"
              priority
            />
          </div>
        </motion.div>

        {/* RIGHT SIDE - Text */}
        <motion.div
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1 }}
          className="
            w-full md:w-[48%]
            text-center md:text-left
            space-y-3 sm:space-y-4 md:space-y-6
            px-2 sm:px-0
          "
        >
          {/* Name + Subtitle Closer Together */}
          <div className="space-y-1 sm:space-y-1.5">
            <p className="text-xs uppercase tracking-[0.28em] text-primary font-semibold">Developer · Creator · Music lover</p>
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-serif font-medium text-foreground leading-[1.02] tracking-tight">
              Adharsh D
            </h1>
            <p className="text-lg sm:text-xl md:text-2xl font-medium text-primary font-sans tracking-tight">
              Software Developer
            </p>
          </div>

          {/* Tagline (hidden on mobile to save space) */}
          <p className="hidden sm:block text-base md:text-lg text-muted-foreground max-w-md mx-auto md:mx-0 leading-snug">
            Crafting digital harmony where design, code, and music flow together.
          </p>

          {/* Description (shortened on mobile) */}
          <p className="text-sm sm:text-base text-foreground/90 max-w-lg mx-auto md:mx-0 leading-relaxed">
            <span className="sm:hidden">
              I’m a full-stack developer & music lover blending creativity and code.
            </span>
            <span className="hidden sm:inline">
              I’m a full-stack developer and a passionate music lover blending
              technology, art, and emotion to build web experiences that feel timeless.
              When not coding, I’m learning guitar strings that echo the rhythm of creativity.
            </span>
          </p>

          {/* Malayalam line */}
          <p lang="ml" className="font-malayalam text-sm sm:text-base text-primary/90 max-w-lg mx-auto md:mx-0 leading-relaxed">
            “സംഗീതവും കോഡും രണ്ടും എനിക്ക് മനസിലായിട്ടില്ല പക്ഷെ അതിനെ മനസിലാക്കാൻ ഉള്ള ശ്രമങ്ങൾ ഞാൻ നടത്താറുണ്ട്”
            <br />
            <span className="text-foreground/60">
              One chord or one line of code at a time.
            </span>
          </p>

          {/* Button (raised slightly) */}
          <div className="flex justify-center md:justify-end">
            <ResumeButton />
          </div>

        </motion.div>
      </section>
    </main>
  );
}
