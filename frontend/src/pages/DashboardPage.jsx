import { useEffect, useState } from "react";
import PageHeader from "../components/ui/PageHeader";
import { typeName } from "../components/ui/Badges";
import { getRequests } from "../api/requests";
import { getModelInfo } from "../api/predictions";
import { useAuth } from "../context/AuthContext";
import { CheckCircle2, XCircle } from "lucide-react";

export default function DashboardPage() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [modelInfo, setModelInfo] = useState(null);
  const [apiOnline, setApiOnline] = useState(null); // null while checking
  const [loading, setLoading] = useState(true);

  // Greeting based on time of day
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long", year: "numeric", month: "long", day: "numeric"
  });

  useEffect(() => {
    const load = async () => {
      try {
        const requestsCall = getRequests({ limit: 1000 });
        // Set the status as soon as this call settles, without waiting for the model info
        requestsCall.then(() => setApiOnline(true), () => setApiOnline(false));

        const [reqs, model] = await Promise.allSettled([
          requestsCall,
          getModelInfo(),
        ]);

        if (reqs.status === "fulfilled") {
          const data = Array.isArray(reqs.value)
            ? reqs.value
            : (reqs.value?.items ?? []);
          setRequests(data);
        }
        if (model.status === "fulfilled") setModelInfo(model.value);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const total = requests.length;
  const pending = requests.filter((r) => r.status === "pending").length;
  const completed = requests.filter((r) => r.status === "completed").length;

  // Request type breakdown
  const typeCounts = requests.reduce((acc, r) => {
    acc[r.request_type] = (acc[r.request_type] ?? 0) + 1;
    return acc;
  }, {});

  const stats = [
    ["Total requests", total, "All time"],
    ["Pending", pending, "Awaiting action"],
    ["Completed", completed, "Successfully resolved"],
  ];

  return (
    <div className="ui space-y-4">
      <PageHeader eyebrow={today} title={`${greeting}, ${user?.full_name?.split(' ')[0] ?? 'Admin'}`}>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${apiOnline === null ? "bg-muted" : apiOnline ? "bg-ok" : "bg-bad"}`} />
          {apiOnline === null ? "Checking API…" : apiOnline ? "API online" : "API offline"}
        </span>
        {modelInfo && <> · {modelInfo.model_type ?? "Logistic Regression"} model loaded</>}
      </PageHeader>

      <dl className="ui-card grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {stats.map(([label, value, note]) => (
          <div key={label} className="p-4">
            <dt className="ui-heading">{label}</dt>
            <dd className="font-display text-4xl font-bold text-navy-900">{loading ? "—" : value}</dd>
            <dd className="text-xs text-muted">{note}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="ui-card p-4">
          <h2 className="font-display text-2xl font-bold text-navy-900">Prediction model</h2>
          <p className="mb-2 text-sm text-muted">Prototype model trained on synthetic data</p>
          <dl className="divide-y divide-line text-sm">
            <Row label="Model" value={modelInfo?.model_type ?? "Logistic Regression"} />
            <Row label="Features" value={modelInfo?.feature_count ?? 19} />
            <Row
              label="Status"
              value={
                modelInfo?.model_loaded ? (
                  <span className="inline-flex items-center gap-1.5 text-ok">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Loaded
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-bad">
                    <XCircle className="h-4 w-4" aria-hidden="true" /> Not loaded
                  </span>
                )
              }
            />
          </dl>
        </section>

        <section className="ui-card p-4">
          <h2 className="mb-3 font-display text-2xl font-bold text-navy-900">Request types</h2>
          {!loading && total === 0 && <p className="text-sm text-muted">No requests yet.</p>}
          <ul className="space-y-3">
            {Object.entries(typeCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([type, count]) => {
                const pct = total ? Math.round((count / total) * 100) : 0;
                return (
                  <li key={type}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-medium">{typeName(type)}</span>
                      <span className="tabular-nums text-muted">{count} ({pct}%)</span>
                    </div>
                    <div aria-hidden="true" className="h-2 rounded bg-line/60">
                      <div className="h-2 rounded bg-navy-900" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
