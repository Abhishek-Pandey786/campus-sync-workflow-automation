import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LabelList } from "recharts";
import { getRequests } from "../api/requests";
import PageHeader from "../components/ui/PageHeader";
import { typeName } from "../components/ui/Badges";

const NAVY = "#14213D";
const MUTED = "#575D6B";
const STATUSES = [["pending", "Pending"], ["in_progress", "In progress"], ["completed", "Completed"], ["rejected", "Rejected"]];
const PRIORITIES = [[3, "High"], [2, "Medium"], [1, "Low"]];

/** One measure, one colour: horizontal bars with the value written at the end of each. */
function CountChart({ title, data }) {
  return (
    <section className="ui-card p-4">
      <h2 className="mb-2 font-display text-2xl font-bold text-navy-900">{title}</h2>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={data.length * 40 + 12}>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 32, bottom: 4, left: 0 }} accessibilityLayer={false}>
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={92} tick={{ fill: MUTED, fontSize: 12 }} axisLine={{ stroke: "#877F6E" }} tickLine={false} />
            <Tooltip
              cursor={{ fill: "#FAF6EE" }}
              contentStyle={{ background: "#FFFFFF", border: "1px solid #E4DCCB", borderRadius: 6, fontSize: 13 }}
              formatter={(value) => [value, "Requests"]}
            />
            <Bar dataKey="value" fill={NAVY} barSize={18} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              <LabelList dataKey="value" position="right" fill="#1C1F26" fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.name}><th scope="row">{d.name}</th><td>{d.value}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function AnalyticsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = () => {
    setLoading(true);
    setError(null);
    getRequests({ limit: 1000 })
      .then((data) =>
        setRequests(Array.isArray(data) ? data : (data?.items ?? []))
      )
      .catch((e) => {
        setError(
          e?.friendlyMessage ||
          e?.response?.data?.detail ||
          'Failed to load analytics data. Is the backend running?'
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const total = requests.length;
  const count = (test) => requests.filter(test).length;

  const byType = Object.entries(
    requests.reduce((acc, r) => {
      acc[r.request_type] = (acc[r.request_type] ?? 0) + 1;
      return acc;
    }, {})
  ).map(([type, value]) => ({ name: typeName(type), value }))
    .sort((a, b) => b.value - a.value);
  const byStatus = STATUSES.map(([key, name]) => ({ name, value: count((r) => r.status === key) }));
  const byPriority = PRIORITIES.map(([key, name]) => ({ name, value: count((r) => r.priority === key) }));

  return (
    <div className="ui space-y-4">
      <PageHeader eyebrow="Reporting" title="Analytics">
        {!loading && !error && `Based on ${total} service request${total !== 1 ? "s" : ""}`}
      </PageHeader>

      {loading ? (
        <div role="status" aria-label="Loading analytics" className="grid gap-4 lg:grid-cols-2">
          {[1, 2].map((i) => <div key={i} className="ui-card h-56 animate-pulse motion-reduce:animate-none" />)}
        </div>
      ) : error ? (
        <div className="ui-card flex flex-col items-start gap-3 p-4">
          <p role="alert" className="ui-error">{error}</p>
          <button type="button" onClick={loadData} className="ui-btn-secondary">Retry</button>
        </div>
      ) : total === 0 ? (
        <p className="ui-card p-10 text-center text-sm text-muted">No requests yet, so there is nothing to chart.</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <CountChart title="Requests by type" data={byType} />
          <CountChart title="Requests by status" data={byStatus} />
          <CountChart title="Requests by priority" data={byPriority} />
        </div>
      )}
    </div>
  );
}
