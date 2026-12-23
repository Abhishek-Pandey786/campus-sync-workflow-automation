import { useEffect, useState, useCallback } from "react";
import { getAlerts, triggerScan, escalateRequest } from "../api/alerts";
import { useAuth } from "../context/AuthContext";
import PageHeader from "../components/ui/PageHeader";
import { typeName } from "../components/ui/Badges";
import { AlertTriangle, AlertOctagon, AlertCircle, CheckCircle2, Search, Loader2 } from "lucide-react";

const URGENCY_CONFIG = {
  critical: { label: "Critical", badge: "border-bad bg-bad text-white", bar: "bg-bad", edge: "border-l-bad", icon: AlertOctagon },
  high: { label: "High", badge: "border-bad/50 bg-bad/10 text-bad", bar: "bg-bad", edge: "border-l-bad/60", icon: AlertTriangle },
  medium: { label: "Medium", badge: "border-warn/50 bg-warn/10 text-warn", bar: "bg-warn", edge: "border-l-warn", icon: AlertCircle },
  low: { label: "Low", badge: "border-ok/50 bg-ok/10 text-ok", bar: "bg-ok", edge: "border-l-ok", icon: CheckCircle2 },
};

function SlaCountdown({ hours }) {
  if (hours === null || hours === undefined) return <span className="text-muted">—</span>;
  if (hours <= 0) return <span className="font-bold text-bad">Breached {Math.abs(hours).toFixed(1)}h ago</span>;
  return (
    <span className={`font-medium ${hours < 6 ? "text-bad" : hours < 24 ? "text-warn" : "text-ink"}`}>
      {hours.toFixed(1)}h left
    </span>
  );
}

function RiskBar({ score, fill }) {
  const pct = Math.round(score * 100);
  return (
    <div className="flex items-center gap-2">
      <div aria-hidden="true" className="h-2 flex-1 rounded bg-line/60">
        <div className={`h-2 rounded ${fill}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 text-right tabular-nums">{pct}%</span>
    </div>
  );
}

export default function AlertsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [escalating, setEscalating] = useState(null);
  const [notesMap, setNotesMap] = useState({});
  const [error, setError] = useState(null);

  const fetchAlerts = useCallback(() => {
    setLoading(true);
    setError(null);
    getAlerts()
      .then((data) => setAlerts(Array.isArray(data) ? data : []))
      .catch((e) =>
        setError(e?.response?.data?.detail || "Failed to load alerts")
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const handleScan = async () => {
    setScanning(true);
    setScanResult(null);
    try {
      const result = await triggerScan();
      setScanResult(result);
      fetchAlerts();
    } catch (e) {
      setError(e?.response?.data?.detail || "Scan failed");
    } finally {
      setScanning(false);
    }
  };

  const handleEscalate = async (requestId) => {
    setEscalating(requestId);
    try {
      await escalateRequest(requestId, notesMap[requestId] || "");
      fetchAlerts();
    } catch (e) {
      setError(e?.response?.data?.detail || "Escalation failed");
    } finally {
      setEscalating(null);
    }
  };

  const countByUrgency = alerts.reduce((acc, a) => {
    acc[a.urgency] = (acc[a.urgency] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="ui space-y-4">
      <PageHeader
        eyebrow="Monitoring"
        title="Delay risk alerts"
        action={isAdmin && (
          <button type="button" onClick={handleScan} disabled={scanning} className="ui-btn-primary">
            {scanning
              ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Scanning…</>
              : <><Search className="h-4 w-4" aria-hidden="true" /> Run Alert Scan</>}
          </button>
        )}
      >
        <span role="status">{alerts.length} high-risk request{alerts.length !== 1 ? "s" : ""} detected</span>
      </PageHeader>

      {scanResult && (
        <p role="status" className="ui-card border-l-4 border-l-navy-900 px-4 py-3 text-sm">
          <strong>Scan complete.</strong> Scanned {scanResult.scanned} active requests · Flagged {scanResult.flagged} ·
          Emails sent {scanResult.notified}
        </p>
      )}

      {error && (
        <p role="alert" className="ui-error">
          <AlertOctagon className="h-4 w-4 shrink-0" aria-hidden="true" />{error}
        </p>
      )}

      {alerts.length > 0 && (
        <dl className="ui-card grid grid-cols-4">
          {["critical", "high", "medium", "low"].map((u) => (
            <div key={u} className="border-r border-line p-3 text-center last:border-r-0">
              <dt className="text-xs text-muted">{URGENCY_CONFIG[u].label}</dt>
              <dd className="font-display text-3xl font-bold text-navy-900">{countByUrgency[u] || 0}</dd>
            </div>
          ))}
        </dl>
      )}

      {loading && !alerts.length ? (
        <p role="status" className="ui-card flex items-center justify-center gap-2 p-10 text-sm text-muted">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Loading alerts…
        </p>
      ) : alerts.length === 0 ? (
        <div className="ui-card p-10 text-center">
          <p className="font-semibold text-navy-900">No high-risk requests right now</p>
          <p className="mt-1 text-sm text-muted">No active request is currently scored as high risk.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {alerts.map((alert) => {
            const cfg = URGENCY_CONFIG[alert.urgency] || URGENCY_CONFIG.medium;
            const Icon = cfg.icon;
            return (
              <li key={alert.request_id} className={`ui-card space-y-3 border-l-4 p-4 ${cfg.edge}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-2xl font-bold text-navy-900">Request #{alert.request_id}</h2>
                    <p className="break-words text-sm text-muted">
                      {typeName(alert.request_type)} · <span className="text-ink">{alert.title}</span>
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold ${cfg.badge}`}>
                    <Icon className="h-3 w-3" aria-hidden="true" />{cfg.label}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-muted">Student</dt>
                    <dd className="break-words">{alert.student_name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Stage</dt>
                    <dd className="capitalize">{alert.current_stage}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">SLA remaining</dt>
                    <dd><SlaCountdown hours={alert.hours_remaining} /></dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Risk score</dt>
                    <dd><RiskBar score={alert.risk_score} fill={cfg.bar} /></dd>
                  </div>
                </dl>

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                    <input
                      type="text"
                      aria-label={`Escalation notes for request ${alert.request_id}`}
                      placeholder="Escalation notes (optional)"
                      value={notesMap[alert.request_id] || ""}
                      onChange={(e) => setNotesMap((m) => ({ ...m, [alert.request_id]: e.target.value }))}
                      className="ui-input min-w-[180px] flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => handleEscalate(alert.request_id)}
                      disabled={escalating === alert.request_id}
                      className="ui-btn-secondary"
                    >
                      {escalating === alert.request_id
                        ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Escalating…</>
                        : "Escalate"}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
