import { TrendingUp } from "lucide-react";

const RISK = {
  high: { label: "High Risk", text: "text-bad", stroke: "stroke-bad" },
  medium: { label: "Medium Risk", text: "text-warn", stroke: "stroke-warn" },
  low: { label: "Low Risk", text: "text-ok", stroke: "stroke-ok" },
};
const CIRCUMFERENCE = 2 * Math.PI * 54;

export default function PredictionResult({ result }) {
  if (!result) return null;

  const prob = result.prediction_score;
  const risk = RISK[prob >= 0.7 ? "high" : prob >= 0.5 ? "medium" : "low"];
  const confidence = result.confidence?.charAt(0).toUpperCase() + result.confidence?.slice(1);
  const status = result.is_likely_delayed
    ? "border-bad/40 bg-bad/10 text-bad"
    : result.sla_breached
    ? "border-line bg-cream text-ink"
    : "border-ok/40 bg-ok/10 text-ok";

  return (
    <section aria-label="Prediction results" className="ui-card space-y-5 p-4">
      <h2 className="font-display text-2xl font-bold text-navy-900">Prediction results</h2>

      <div className="grid divide-y divide-line border-y border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="flex flex-col items-center py-4">
          <p className="ui-heading mb-2">{result.sla_breached ? "Model's delay probability" : "Delay probability"}</p>
          <div className="relative h-28 w-28">
            <svg aria-hidden="true" className="h-full w-full -rotate-90" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="54" fill="none" strokeWidth="8" className="stroke-line" />
              <circle cx="60" cy="60" r="54" fill="none" strokeWidth="8" className={risk.stroke}
                strokeDasharray={CIRCUMFERENCE} strokeDashoffset={CIRCUMFERENCE * (1 - prob)} />
            </svg>
            <span className={`absolute inset-0 flex items-center justify-center text-2xl font-semibold ${risk.text}`}>
              {(prob * 100).toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center gap-2 py-4">
          <p className="ui-heading">{result.sla_breached ? "Model estimate" : "Status"}</p>
          <p className={`inline-flex items-center gap-2 rounded border px-3 py-1.5 text-sm font-semibold ${status}`}>
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
            {result.is_likely_delayed ? "Likely Delayed" : "On-Time"}
          </p>
          <p className={`text-sm font-medium ${risk.text}`}>{risk.label}</p>
        </div>

        <div className="flex flex-col items-center justify-center gap-2 py-4">
          <p className="ui-heading">Confidence</p>
          <p className="font-display text-3xl font-bold text-navy-900">{confidence}</p>
        </div>
      </div>

      <div>
        <h3 className="ui-heading mb-1">Explanation</h3>
        <p className="text-sm leading-relaxed">{result.explanation}</p>
      </div>

      {result.contributing_factors?.length > 0 && (
        <div>
          <h3 className="ui-heading mb-1">Contributing factors</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm marker:text-gold-700">
            {result.contributing_factors.map((f, i) => <li key={i}>{f}</li>)}
          </ul>
        </div>
      )}

      <div>
        <h3 className="ui-heading mb-1">Recommendation</h3>
        <p className="text-sm leading-relaxed">{result.recommendation}</p>
      </div>
    </section>
  );
}
