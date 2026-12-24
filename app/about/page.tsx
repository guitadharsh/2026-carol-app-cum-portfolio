"use client";

import Image from "next/image";
import familyImage from "@/public/assets/images/actor-4.png";

const About = () => {
  return (
    <section className="flex flex-col md:flex-row items-center justify-center gap-10 px-6 py-12 max-w-5xl mx-auto text-center md:text-left">
      {/* 👨‍👩‍👧 Family Image */}
      <div className="relative w-48 h-48 md:w-80 md:h-80 rounded-[2rem] overflow-hidden shadow-[0_24px_70px_rgba(23,43,38,0.16)] border border-white/80 ring-1 ring-foreground/5">
        <Image
          src={familyImage}
          alt="My Family"
          fill
          className="object-cover rounded-2xl"
        />
      </div>

      {/* 💬 About Content */}
      <div className="max-w-xl space-y-5">
        <p className="text-xs uppercase tracking-[0.26em] text-primary font-semibold">A little about me</p>
        <h2 className="text-3xl md:text-4xl font-serif font-medium text-foreground flex flex-wrap items-baseline gap-2 md:items-end">
          Rooted in Kerala
          <div lang="ml" className="font-malayalam text-sm sm:text-base text-primary/80 block w-full md:text-left">
            തിരുവനന്തപുരം
          </div>
        </h2>

        <p className="text-muted-foreground leading-relaxed text-base md:text-lg">
          I’m a <strong>Malayali</strong> rooted in Kerala, India. A{" "}
          <strong>software developer</strong> by profession and a{" "}
          <strong>music enthusiast</strong> by heart. With around{" "}
          <strong>3 years of experience</strong> in building digital products,
          I’m constantly learning how to blend logic with emotion.
        </p>

        <p className="text-muted-foreground leading-relaxed text-base md:text-lg">
          I love listening to tunes, even though I’m still searching for my
          perfect <em>tones and chords</em>. Music, like code, speaks to me, I
          just haven’t learned all its words yet.
        </p>

        <p className="border-l-2 border-accent pl-4 text-foreground/80 font-serif text-lg italic">
          I find beauty in thoughtful details, meaningful stories, and simple things done well.
        </p>
      </div>
    </section>
  );
};

export default About;
