import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function ResumeButton() {
  return (
    <div className="flex justify-center md:justify-start group" title="Open my resume in a new tab">
      <Link href="/assets/docs/resume.pdf" target="_blank" rel="noopener noreferrer">
        <Button
          size="lg"
          className="relative bg-primary text-primary-foreground hover:bg-primary/90 transition-all rounded-full shadow-lg shadow-primary/15 text-sm sm:text-base px-6 sm:px-8 overflow-hidden"
        >
          <span className="relative z-10 font-serif tracking-wide">
            View my resume
          </span>
        </Button>
      </Link>
    </div>
  );
}
