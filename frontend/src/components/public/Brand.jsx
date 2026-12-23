import { Link } from "react-router-dom";

export default function Brand({ light = false }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" width="34" height="34" />
      <span className={`font-display text-2xl font-bold ${light ? "text-white" : "text-navy-900"}`}>
        Campus<em className={`not-italic ${light ? "text-gold-400" : "text-gold-700"}`}>Sync</em>
      </span>
    </Link>
  );
}
