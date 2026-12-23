import { useRef, useState } from "react";
import PredictionResult from "../components/PredictionResult";
import PageHeader from "../components/ui/PageHeader";
import { typeName } from "../components/ui/Badges";
import { predictDelay } from "../api/predictions";
import { Loader2, TriangleAlert } from "lucide-react";

const REQUEST_TYPES = [
  "certificate",
  "hostel",
  "it_support",
  "library",
  "exam",
  "transcript",
];
const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const DEFAULT_FORM = {
  request_type: "certificate",
  priority: 3,
  created_hour: 10,
  created_day_of_week: 0,
  handler_workload: 2,
  stage_created_duration: 1,
  stage_assigned_duration: 2,
  stage_verified_duration: 3,
  stage_approved_duration: 4,
  stage_processed_duration: 5,
  final_stage: "completed",
};

export default function PredictionsPage() {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Bumped on every input change, so a reply for old inputs is never shown
  const inputVersion = useRef(0);
  const clearResult = () => {
    inputVersion.current += 1;
    setResult(null);
    setError(null);
  };

  const set = (key, val) => {
    setForm((f) => ({ ...f, [key]: val }));
    clearResult();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    const version = inputVersion.current;
    try {
      const payload = {
        ...form,
        priority: Number(form.priority),
        created_hour: Number(form.created_hour),
        created_day_of_week: Number(form.created_day_of_week),
        handler_workload: Number(form.handler_workload),
        stage_created_duration: Number(form.stage_created_duration),
        stage_assigned_duration: Number(form.stage_assigned_duration),
        stage_verified_duration: Number(form.stage_verified_duration),
        stage_approved_duration: Number(form.stage_approved_duration),
        stage_processed_duration: Number(form.stage_processed_duration),
      };
      const data = await predictDelay(payload);
      if (version === inputVersion.current) {
        setResult({ ...data });
      }
    } catch (err) {
      const status = err.response?.status;
      if (status === 503) {
        setError(
          "The prediction model is not loaded. Please contact your administrator."
        );
      } else {
        setError(
          err.friendlyMessage ??
          err.response?.data?.detail ??
          "Prediction failed. Please check that the backend server is running."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const loadPreset = (preset) => {
    const presets = {
      low: {
        request_type: "certificate",
        priority: 3,
        created_hour: 10,
        created_day_of_week: 1, // Tuesday
        handler_workload: 3,
        stage_created_duration: 4,
        stage_assigned_duration: 6,
        stage_verified_duration: 10,
        stage_approved_duration: 10,
        stage_processed_duration: 20, // Total 50 hrs. SLA is 72. Risk: ~0%
        final_stage: "completed",
      },
      medium: {
        request_type: "hostel",
        priority: 2,
        created_hour: 14,
        created_day_of_week: 0, // Monday
        handler_workload: 6,
        stage_created_duration: 5,
        stage_assigned_duration: 7,
        stage_verified_duration: 10,
        stage_approved_duration: 12,
        stage_processed_duration: 14, // Total 48 hrs. SLA is 48. Risk: ~61.8%
        final_stage: "completed",
      },
      high: {
        request_type: "certificate",
        priority: 1,
        created_hour: 16,
        created_day_of_week: 4, // Friday
        handler_workload: 9,
        stage_created_duration: 6,
        stage_assigned_duration: 10,
        stage_verified_duration: 15,
        stage_approved_duration: 15,
        stage_processed_duration: 22, // Total 68 hrs. SLA is 72 but weak conditions push risk very high.
        final_stage: "completed",
      },
    };
    setForm(presets[preset]);
    clearResult();
  };

  const sliders = [
    ["priority", "Priority", 1, 3, form.priority, ["1 (Low)", "2 (Medium)", "3 (High)"]],
    ["created_hour", "Submission hour", 0, 23, `${form.created_hour}:00`, ["0:00", "12:00", "23:00"]],
    ["handler_workload", "Handler workload", 1, 10, form.handler_workload, ["1 (Light)", "5", "10 (Heavy)"]],
  ];
  const slider = ([key, label, min, max, shown, marks]) => (
    <div key={key}>
      <label htmlFor={key} className="ui-label">
        {label}: <span className="font-semibold text-navy-900">{shown}</span>
      </label>
      <input id={key} type="range" min={min} max={max} step="1" value={form[key]}
        onChange={(e) => set(key, e.target.value)} className="w-full accent-navy-900" />
      <div aria-hidden="true" className="flex justify-between text-xs text-muted">
        {marks.map((m) => <span key={m}>{m}</span>)}
      </div>
    </div>
  );
  const totalHours = [
    "stage_created_duration", "stage_assigned_duration", "stage_verified_duration",
    "stage_approved_duration", "stage_processed_duration",
  ].reduce((sum, key) => sum + Number(form[key]), 0);

  return (
    <div className="ui space-y-4">
      <PageHeader eyebrow="Prototype" title="Delay prediction">
        Estimate delay risk from request details and stage durations. The model is trained on synthetic data.
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-muted">Quick presets:</span>
        {[["low", "Low Risk"], ["medium", "Medium Risk"], ["high", "High Risk"]].map(([key, label]) => (
          <button key={key} type="button" onClick={() => loadPreset(key)} className="ui-btn-secondary">{label}</button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="ui-card space-y-4 p-4">
            <h2 className="font-display text-2xl font-bold text-navy-900">Request details</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="request_type" className="ui-label">Request type</label>
                <select id="request_type" value={form.request_type} onChange={(e) => set("request_type", e.target.value)} className="ui-input">
                  {REQUEST_TYPES.map((t) => <option key={t} value={t}>{typeName(t)}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="created_day" className="ui-label">Day of week</label>
                <select id="created_day" value={form.created_day_of_week} onChange={(e) => set("created_day_of_week", e.target.value)} className="ui-input">
                  {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                </select>
              </div>
            </div>
            {sliders.map(slider)}
          </section>

          <section className="ui-card space-y-3 p-4">
            <h2 className="font-display text-2xl font-bold text-navy-900">Stage durations (hours)</h2>
            {[
              ["stage_created_duration", "Created stage"],
              ["stage_assigned_duration", "Assigned stage"],
              ["stage_verified_duration", "Verified stage"],
              ["stage_approved_duration", "Approved stage"],
              ["stage_processed_duration", "Processed stage"],
            ].map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-3">
                <label htmlFor={key} className="text-sm font-medium">{label}</label>
                <input id={key} type="number" min="0" step="any" value={form[key]}
                  onChange={(e) => set(key, e.target.value)} className="ui-input w-28 tabular-nums" />
              </div>
            ))}
            <p className="flex justify-between border-t border-line pt-3 text-sm">
              <span className="font-medium text-muted">Total duration</span>
              <span className="font-semibold tabular-nums text-navy-900">{totalHours.toFixed(1)} hrs</span>
            </p>
          </section>
        </div>

        {error && (
          <p role="alert" className="ui-error">
            <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />{error}
          </p>
        )}

        <button type="submit" disabled={loading} className="ui-btn-primary">
          {loading
            ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Predicting…</>
            : "Predict delay risk"}
        </button>
      </form>

      {/* Results */}
      {result?.sla_breached && (
        <div role="alert" className="flex items-start gap-3 rounded-md border-2 border-bad bg-bad/10 px-4 py-3 text-bad">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Already over SLA</p>
            <p className="text-sm">
              The stage durations you entered add up to more than the SLA for
              this request type. This is a fixed rule. The model&apos;s estimate
              below is separate.
            </p>
          </div>
        </div>
      )}

      <PredictionResult result={result} />
    </div>
  );
}
