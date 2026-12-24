"use client";

import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Home, User, Briefcase, Mail, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const FloatingBar = () => {
    const [activeSection, setActiveSection] = useState("home");
    const [menuOpen, setMenuOpen] = useState(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const pathname = usePathname();

    // Load sound once
    useEffect(() => {
        audioRef.current = new Audio("/assets/audio/bubble.mp3");
        if (audioRef.current) {
            audioRef.current.volume = 0.2;
        }
    }, []);

    const playSound = () => {
        if (audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {
            });
        }
    };

    const navItems = [
        { id: "home", label: "Home", href: "/", icon: Home },
        { id: "about", label: "About", href: "/about", icon: User },
        { id: "experience", label: "Experience", href: "/experience", icon: Briefcase },
        { id: "contact", label: "Contact", href: "/contact", icon: Mail },
    ];

    useEffect(() => {
        const newSection = navItems.find(({ href }) => href === pathname)?.id ?? "home";
        setActiveSection((previous) => {
            if (previous !== newSection) playSound();
            return newSection;
        });
        setMenuOpen(false);
    }, [pathname]);

    useEffect(() => {
        if (pathname !== "/") return;

        const sectionIds = navItems.map(({ id }) => id);
        const observer = new IntersectionObserver((entries) => {
            const visible = entries
                .filter((entry) => entry.isIntersecting)
                .sort((first, second) => second.intersectionRatio - first.intersectionRatio)[0];
            if (visible) setActiveSection(visible.target.id);
        }, { rootMargin: "-20% 0px -45% 0px", threshold: [0, 0.25, 0.5] });

        sectionIds.forEach((id) => {
            const section = document.getElementById(id);
            if (section) observer.observe(section);
        });

        return () => observer.disconnect();
    }, [pathname]);

    const getHref = (id: string, route: string) =>
        pathname === "/" && id !== "home" ? `/#${id}` : route;

    return (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 select-none">
            {/* Desktop View */}
            <div className="hidden sm:flex items-center gap-2 px-2 py-2 bg-card/85 border border-border rounded-full shadow-lg shadow-foreground/5 font-sans backdrop-blur-xl">
                {navItems.map(({ id, label, href, icon: Icon }) => (
                    <Link
                        key={id}
                        href={getHref(id, href)}
                        onClick={playSound}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm transition-all cursor-pointer hover:scale-110 active:scale-95
            ${activeSection === id
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "hover:bg-secondary text-muted-foreground hover:text-foreground"
                            }`}
                    >
                        <Icon size={16} />
                        <span>{label}</span>
                    </Link>
                ))}
            </div>

            {/* Mobile View */}
            <div className="md:hidden fixed bottom-155 left-26 z-50 flex flex-col items-end">
                <motion.button
                    onClick={() => setMenuOpen((prev) => !prev)}
                    whileTap={{ scale: 0.9 }}
                    className="w-12 h-12 rounded-full bg-card border border-border shadow-lg flex justify-center items-center text-foreground cursor-pointer"
                >
                    {menuOpen ? <X size={22} /> : <Menu size={22} />}
                </motion.button>

                <AnimatePresence>
                    {menuOpen && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0, y: -10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0, y: -10 }}
                            transition={{ duration: 0.4, ease: "easeOut" }}
                            className="absolute top-16 right-0 flex flex-col items-end gap-3"
                        >
                            {navItems.map(({ id, label, href, icon: Icon }) => (
                                <Link
                                    key={id}
                                    href={getHref(id, href)}
                                    aria-label={label}
                                    onClick={() => { setMenuOpen(false); playSound(); }}
                                    className={`w-12 h-12 rounded-full flex justify-center items-center border shadow-md transition-all cursor-pointer hover:scale-110 active:scale-90
                  ${activeSection === id
                                            ? "bg-primary border-primary text-primary-foreground"
                                            : "bg-card/95 border-border text-muted-foreground hover:bg-secondary"
                                        }`}
                                >
                                    <Icon size={18} />
                                </Link>
                            ))}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default FloatingBar;
