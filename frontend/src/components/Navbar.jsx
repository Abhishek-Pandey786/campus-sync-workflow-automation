import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Brand from "./public/Brand";

const ADMIN_NAV = [
  { to: "/", label: "Dashboard" },
  { to: "/requests", label: "Requests" },
  { to: "/predictions", label: "Predictions" },
  { to: "/analytics", label: "Analytics" },
  { to: "/alerts", label: "Alerts" },
];

const STUDENT_NAV = [
  { to: "/requests", label: "My Requests" },
  { to: "/predictions", label: "Predictions" },
];

export default function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [condensed, setCondensed] = useState(false);
  const [open, setOpen] = useState(null); // "account" | "mobile" | null
  const accountRef = useRef(null);
  const accountButton = useRef(null);
  const mobileButton = useRef(null);

  const links = isAdmin ? ADMIN_NAV : STUDENT_NAV;
  const name = user?.full_name || user?.email || "";
  const role = isAdmin ? "Admin" : "Student";

  useEffect(() => {
    // Two thresholds, so shrinking the header cannot flip it straight back on a short page
    const onScroll = () => setCondensed((was) => window.scrollY > (was ? 8 : 64));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(null), [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      (open === "account" ? accountButton : mobileButton).current?.focus();
    };
    const onPointer = (e) => {
      if (open === "account" && !accountRef.current?.contains(e.target)) setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  // Go to "/" in the same render as signing out, so no protected page redirects to /login
  const handleLogout = () => {
    navigate("/");
    logout();
    window.scrollTo(0, 0);
  };

  const toggle = (menu) => setOpen((current) => (current === menu ? null : menu));
  const panel = (menu) =>
    `transition-all duration-300 ${open === menu ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0"}`;
  const current = (to) => (pathname === to ? "page" : undefined);
  const logoutButton = (
    <button type="button" onClick={handleLogout} className="app-menu-item">
      <LogOut className="h-4 w-4" aria-hidden="true" /> Logout
    </button>
  );

  return (
    <header className={`app-header sticky top-0 z-40 border-b border-line bg-paper transition-shadow duration-300 ${condensed ? "shadow-md" : ""}`}>
      <div className={`mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 transition-all duration-300 sm:px-6 lg:px-8 ${condensed ? "h-14" : "h-20"}`}>
        <Brand />

        <nav aria-label="Main" className="hidden flex-1 items-center gap-7 lg:flex">
          {links.map((l) => (
            <Link key={l.to} to={l.to} aria-current={current(l.to)} className="app-link">{l.label}</Link>
          ))}
        </nav>

        <div ref={accountRef} className="relative hidden lg:block">
          <button
            ref={accountButton}
            type="button"
            onClick={() => toggle("account")}
            aria-expanded={open === "account"}
            aria-controls="account-menu"
            className="flex min-h-[44px] items-center gap-2 rounded px-2 text-sm font-medium text-navy-900"
          >
            <span className="max-w-[12rem] truncate">{name}</span>
            <span className="rounded border border-line bg-cream px-2 py-0.5 text-xs font-semibold text-gold-700">{role}</span>
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </button>
          <div id="account-menu" className={`absolute right-0 top-full mt-1 w-60 rounded-md border border-line bg-paper p-2 shadow-lg ${panel("account")}`}>
            <p className="truncate px-3 py-2 text-xs text-muted">{user?.email}</p>
            {logoutButton}
          </div>
        </div>

        <button
          ref={mobileButton}
          type="button"
          onClick={() => toggle("mobile")}
          aria-expanded={open === "mobile"}
          aria-controls="app-mobile-menu"
          aria-label={open === "mobile" ? "Close menu" : "Open menu"}
          className="flex h-11 w-11 items-center justify-center rounded text-navy-900 lg:hidden"
        >
          {open === "mobile" ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      <nav
        id="app-mobile-menu"
        aria-label="Mobile"
        className={`absolute inset-x-0 top-full border-b border-line bg-paper px-4 py-3 shadow-lg lg:hidden ${panel("mobile")}`}
      >
        {links.map((l) => (
          <Link key={l.to} to={l.to} aria-current={current(l.to)} onClick={() => setOpen(null)} className="app-menu-item">
            {l.label}
          </Link>
        ))}
        <div className="mt-2 border-t border-line pt-2">
          <p className="truncate px-3 py-2 text-xs text-muted">{name} · {role}</p>
          {logoutButton}
        </div>
      </nav>
    </header>
  );
}
