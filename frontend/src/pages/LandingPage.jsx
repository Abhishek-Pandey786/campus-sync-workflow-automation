import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Pause, Play } from "lucide-react";
import Brand from "../components/public/Brand";
import PublicHeader from "../components/public/PublicHeader";
import Reveal from "../components/public/Reveal";

// Every statement on this page describes behaviour that exists in the code.
const SLIDES = ["/images/hero-shelves.webp", "/images/hero-desk.webp", "/images/hero-open-book.webp"];

const STAGES = [
  ["Created", "A student submits a request."],
  ["Assigned", "An administrator takes it on."],
  ["Verified", "The details are checked."],
  ["Approved", "The request is approved."],
  ["Processed", "The work is carried out."],
  ["Completed", "The request is closed."],
];

// SLA hours match the values the backend uses
const TYPES = [
  ["Certificate", 72, "certificate"],
  ["Hostel", 48, "hostel"],
  ["IT support", 24, "it-support"],
  ["Library", 48, "library"],
  ["Exam", 96, "exam"],
  ["Transcript", 120, "transcript"],
];

const FIGURES = [
  [TYPES.length, "request types"],
  [STAGES.length, "workflow stages"],
  [2, "roles: student and admin"],
];

const FEATURES = [
  {
    eyebrow: "Students",
    title: "Submit and follow",
    items: [
      "Raise a request with a type and a priority.",
      "See which stage each of your requests has reached.",
      "Open a request to read its history.",
    ],
  },
  {
    eyebrow: "Administrators",
    title: "Process and monitor",
    items: [
      "Assign, advance or reject requests, with a reason on rejection.",
      "Scan active requests that are close to or past their SLA and escalate them.",
      "View charts of requests by type, status and priority.",
    ],
  },
  {
    eyebrow: "Delay prediction",
    title: "An estimate, clearly labelled",
    items: [
      "A prototype model, trained on synthetic data, estimates delay risk from the stage durations you enter.",
      "A separate fixed rule flags entries that are already over their SLA.",
    ],
  },
];

function Hero() {
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  // Later images are requested only once the slideshow is about to need them
  const [loaded, setLoaded] = useState(1);

  useEffect(() => {
    if (still || paused) return undefined;
    const prepare = setTimeout(() => setLoaded((n) => Math.max(n, Math.min(current + 2, SLIDES.length))), 3000);
    const next = setTimeout(() => setCurrent((c) => (c + 1) % SLIDES.length), 6000);
    return () => {
      clearTimeout(prepare);
      clearTimeout(next);
    };
  }, [current, paused, still]);

  return (
    <section className="on-dark relative isolate overflow-hidden bg-navy-950 text-white">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        {SLIDES.slice(0, loaded).map((src, i) => (
          <img key={src} src={src} alt="" className={`hero-slide ${i === current ? "is-current" : ""}`} />
        ))}
        <div className="absolute inset-0 bg-navy-950/80 md:bg-transparent md:bg-gradient-to-r md:from-navy-950/95 md:via-navy-950/80 md:to-navy-950/40" />
      </div>

      <div className="pub-wrap flex min-h-[70vh] flex-col justify-center py-20">
        <Reveal from="left" className="max-w-2xl">
          <p className="eyebrow">Campus service requests</p>
          <h1 className="display mt-4">
            Every request, <em>clearly tracked.</em>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/90">
            Certificates, hostel, IT support, library, exam and transcript requests move through
            six visible stages, from submission to completion.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/login" className="pub-btn-gold">Sign in</Link>
            <Link to="/login?role=student&tab=register" className="pub-btn-ghost">
              Create a student account
            </Link>
          </div>
        </Reveal>
      </div>

      {!still && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play background slideshow" : "Pause background slideshow"}
          className="absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full border border-white/50 bg-navy-950/60 transition-colors duration-300 hover:bg-navy-700"
        >
          {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </button>
      )}
    </section>
  );
}

export default function LandingPage() {
  return (
    <div className="public">
      <PublicHeader />
      <main>
        <Hero />

        <section aria-label="At a glance" className="border-b border-line bg-paper">
          <dl className="pub-wrap grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {FIGURES.map(([value, label], i) => (
              <Reveal key={label} delay={i * 120} className="flex flex-col items-center py-8 text-center">
                <dt className="order-2 text-sm text-muted">{label}</dt>
                <dd className="font-display text-5xl font-bold text-navy-900">{value}</dd>
              </Reveal>
            ))}
          </dl>
        </section>

        <section id="how-it-works" className="pub-wrap scroll-mt-20 py-20">
          <Reveal from="left">
            <p className="eyebrow">How it works</p>
            <h2 className="h-section mt-2">Six stages, <em>nothing hidden</em></h2>
          </Reveal>
          <ol className="mt-10 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {STAGES.map(([name, text], i) => (
              <li key={name}>
                <Reveal delay={(i % 3) * 120} className="border-t-2 border-gold-400 pt-4">
                  <span className="text-sm font-semibold text-gold-700">Stage {i + 1}</span>
                  <h3 className="font-display text-2xl font-bold text-navy-900">{name}</h3>
                  <p className="mt-1 text-muted">{text}</p>
                </Reveal>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm text-muted">
            An administrator can reject a request before it is completed, and records the reason.
          </p>
        </section>

        <section id="request-types" className="scroll-mt-20 border-y border-line bg-paper py-20">
          <div className="pub-wrap">
            <Reveal from="right">
              <p className="eyebrow">Request types</p>
              <h2 className="h-section mt-2">One place for <em>every request</em></h2>
              <p className="mt-3 max-w-xl text-muted">
                Each type has its own service-level agreement (SLA): the time it should be completed within.
              </p>
            </Reveal>
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {TYPES.map(([name, hours, image], i) => (
                <li key={name}>
                  <Reveal delay={(i % 3) * 120}>
                    <figure className="group overflow-hidden rounded-md border border-line bg-cream">
                      <img
                        src={`/images/card-${image}.webp`}
                        alt=""
                        width="720"
                        height="480"
                        loading="lazy"
                        className="aspect-[3/2] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <figcaption className="relative border-t-2 border-gold-400 bg-cream p-4">
                        <h3 className="font-display text-2xl font-bold text-navy-900">{name}</h3>
                        <p className="text-sm text-muted">SLA: {hours} hours</p>
                      </figcaption>
                    </figure>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="features" className="pub-wrap scroll-mt-20 py-20">
          <Reveal from="left">
            <p className="eyebrow">What you can do</p>
            <h2 className="h-section mt-2">Built around <em>two roles</em></h2>
          </Reveal>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i * 120}>
                <div className="h-full rounded-md border border-line bg-paper p-6">
                  <p className="eyebrow">{f.eyebrow}</p>
                  <h3 className="mt-1 font-display text-2xl font-bold text-navy-900">{f.title}</h3>
                  <ul className="mt-4 list-disc space-y-2 pl-5 text-muted marker:text-gold-700">
                    {f.items.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      </main>

      <footer className="on-dark bg-navy-950 text-white/80">
        <div className="pub-wrap grid gap-10 py-14 sm:grid-cols-3">
          <div>
            <Brand light />
            <p className="mt-3 text-sm">Campus service requests, tracked from submission to completion.</p>
          </div>
          <div className="text-sm">
            <p className="eyebrow">Explore</p>
            <ul className="mt-3 space-y-2">
              <li><a className="hover:text-gold-400" href="#how-it-works">How it works</a></li>
              <li><a className="hover:text-gold-400" href="#request-types">Request types</a></li>
              <li><a className="hover:text-gold-400" href="#features">What you can do</a></li>
            </ul>
          </div>
          <div className="text-sm">
            <p className="eyebrow">Account</p>
            <ul className="mt-3 space-y-2">
              <li><Link className="hover:text-gold-400" to="/login">Sign in</Link></li>
              <li><Link className="hover:text-gold-400" to="/login?role=student&tab=register">Create a student account</Link></li>
              <li><a className="hover:text-gold-400" href="/images/SOURCES.md">Image credits</a></li>
            </ul>
          </div>
        </div>
        <p className="border-t border-white/15 py-5 text-center text-xs text-white/70">
          CampusSync · Delay prediction is a prototype trained on synthetic data.
        </p>
      </footer>
    </div>
  );
}
