"use client";

import { motion } from "framer-motion";
import Image from "next/image";

export default function ExperienceCard({
  data,
  onClick,
}: {
  data: any;
  onClick: () => void;
}) {
  return (
    <motion.div
      whileHover={{ y: -5 }}
      transition={{ type: "spring", stiffness: 200, damping: 15 }}
      onClick={onClick}
      className="cursor-pointer rounded-2xl overflow-hidden bg-card border border-border shadow-[0_12px_35px_rgba(23,43,38,0.08)] hover:shadow-[0_20px_45px_rgba(23,43,38,0.14)] transition-all"
    >
      <div className="relative w-full h-44">
        <Image
          src={data.image}
          alt={data.title}
          fill
          className="object-cover"
        />
      </div>
      <div className="p-4">
        <h3 className="font-semibold text-lg text-foreground">{data.title}</h3>
        <p className="text-sm text-muted-foreground">{data.subtitle}</p>
        <p className="text-xs mt-2 text-primary font-medium">{data.year}</p>
      </div>
    </motion.div>
  );
}
