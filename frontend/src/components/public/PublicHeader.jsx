import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import Brand from "./Brand";

const LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#request-types", label: "Request types" },
  { href: "#features", label: "What you can do" },
];

/** Sticky header that condenses on scroll, with an animated mobile menu. */
export default function PublicHeader() {
  const [condensed, setCondensed] = useState(false);
  const [open, setOpen] = useState(false);
  const toggleRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setCondensed(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      className={`sticky top-0 z-40 border-b border-line bg-cream transition-shadow duration-300 ${
        condensed ? "shadow-md" : ""
      }`}
    >
      <div
        className={`pub-wrap flex items-center justify-between transition-all duration-300 ${
          condensed ? "h-14" : "h-20"
        }`}
      >
        <Brand />
        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="pub-link">{l.label}</a>
          ))}
          <Link to="/login" className="pub-btn-navy">Sign in</Link>
        </nav>
        <button
          ref={toggleRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          className="flex h-11 w-11 items-center justify-center rounded text-navy-900 md:hidden"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      <nav
        id="mobile-menu"
        aria-label="Mobile"
        className={`absolute inset-x-0 top-full border-b border-line bg-cream shadow-lg transition-all duration-300 md:hidden ${
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0"
        }`}
      >
        <div className="pub-wrap flex flex-col gap-3 py-4">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="pub-link self-start">
              {l.label}
            </a>
          ))}
          <Link to="/login" className="pub-btn-navy">Sign in</Link>
        </div>
      </nav>
    </header>
  );
}
