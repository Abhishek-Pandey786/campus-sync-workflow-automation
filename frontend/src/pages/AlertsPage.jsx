import { useEffect, useState, useCallback } from "react";
import { getAlerts, triggerScan, escalateRequest } from "../api/alerts";
import { getWorkflowLogs } from "../api/workflows";
import { useAuth } from "../context/AuthContext";
import PageHeader from "../components/ui/PageHeader";
import { typeName } from "../components/ui/Badges";
import { AlertTriangle, AlertOctagon, Search, Loader2 } from "lucide-react";

const LEVEL_CONFIG = {
  breached: { label: "Breached", badge: "border-bad bg-bad text-white", bar: "bg-bad", edge: "border-l-bad", icon: AlertOctagon },
  at_risk: { label: "At risk", badge: "border-warn/50 bg-warn/10 text-warn", bar: "bg-warn", edge: "border-l-warn", icon: AlertTriangle },
};

function SlaCountdown({ hours }) {
  if (hours <= 0) return <span className="font-bold text-bad">Breached {Math.abs(hours).toFixed(1)}h ago</span>;
  return <span className="font-medium text-warn">{hours.toFixed(1)}h left</span>;
}

function SlaBar({ percent, fill }) {
  return (
    <div className="flex items-center gap-2">
      <div aria-hidden="true" className="h-2 flex-1 rounded bg-line/60">
        <div className={`h-2 rounded ${fill}`} style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <span className="min-w-[2.5rem] text-right tabular-nums">{Math.floor(percent)}%</span>
    </div>
  );
}

// Escalations are only recorded as workflow log entries, identified by this action text
const ESCALATION_ACTION = "Escalated by admin";

function EscalationHistory({ history }) {
  if (!history) return null;
  if (history.failed) return <p className="text-sm text-muted">Escalation history could not be loaded.</p>;
  if (!history.count) return null;
  const { created_at: at, handler_name: by } = history.last;
  return (
    <p className="text-sm font-medium text-ink">
      Already escalated {history.count === 1 ? "once" : `${history.count} times`} · last{" "}
      {new Date(at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
      {by ? ` by ${by}` : ""}
    </p>
  );
}

export default function AlertsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [escalating, setEscalating] = useState({});
  const [outcomes, setOutcomes] = useState({});
  const [histories, setHistories] = useState({});
  const [notesMap, setNotesMap] = useState({});
  const [error, setError] = useState(null);

  const loadHistory = useCallback(async (requestId) => {
    let history;
    try {
      const entries = (await getWorkflowLogs(requestId)).filter((l) => l.action.startsWith(ESCALATION_ACTION));
      history = { count: entries.length, last: entries[entries.length - 1] };
    } catch {
      history = { failed: true };
    }
    setHistories((h) => ({ ...h, [requestId]: history }));
  }, []);

  const fetchAlerts = useCallback(() => {
    setLoading(true);
    setError(null);
    getAlerts()
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setAlerts(list);
        if (isAdmin) list.forEach((a) => loadHistory(a.request_id));
      })
      .catch((e) =>
        setError(e?.response?.data?.detail || "Failed to load alerts")
      )
      .finally(() => setLoading(false));
  }, [isAdmin, loadHistory]);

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
    setEscalating((m) => ({ ...m, [requestId]: true }));
    setOutcomes((m) => ({ ...m, [requestId]: null }));
    try {
      await escalateRequest(requestId, notesMap[requestId] || "");
      setOutcomes((m) => ({ ...m, [requestId]: { ok: true, text: "Escalated. Priority set to High and logged." } }));
      await loadHistory(requestId);
    } catch (e) {
      const text = e?.response?.data?.detail || "Escalation failed";
      setOutcomes((m) => ({ ...m, [requestId]: { ok: false, text } }));
    } finally {
      setEscalating((m) => ({ ...m, [requestId]: false }));
    }
  };

  const countByLevel = alerts.reduce((acc, a) => {
    acc[a.level] = (acc[a.level] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="ui space-y-4">
      <PageHeader
        eyebrow="Monitoring"
        title="SLA alerts"
        action={isAdmin && (
          <button type="button" onClick={handleScan} disabled={scanning} className="ui-btn-primary">
            {scanning
              ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Scanning…</>
              : <><Search className="h-4 w-4" aria-hidden="true" /> Run Alert Scan</>}
          </button>
        )}
      >
        <span role="status">{alerts.length} request{alerts.length !== 1 ? "s" : ""} close to or past SLA</span>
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
        <dl className="ui-card grid grid-cols-2">
          {["breached", "at_risk"].map((u) => (
            <div key={u} className="border-r border-line p-3 text-center last:border-r-0">
              <dt className="text-xs text-muted">{LEVEL_CONFIG[u].label}</dt>
              <dd className="font-display text-3xl font-bold text-navy-900">{countByLevel[u] || 0}</dd>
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
          <p className="font-semibold text-navy-900">Nothing close to its SLA</p>
          <p className="mt-1 text-sm text-muted">No active request has used enough of its SLA to be listed.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {alerts.map((alert) => {
            const cfg = LEVEL_CONFIG[alert.level] || LEVEL_CONFIG.at_risk;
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
                    <dt className="text-xs text-muted">SLA used</dt>
                    <dd><SlaBar percent={alert.sla_used_percent} fill={cfg.bar} /></dd>
                  </div>
                </dl>

                {isAdmin && (
                  <div className="space-y-2 border-t border-line pt-3">
                    <EscalationHistory history={histories[alert.request_id]} />
                    <div className="flex flex-wrap items-center gap-2">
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
                        disabled={!!escalating[alert.request_id]}
                        className="ui-btn-secondary"
                      >
                        {escalating[alert.request_id]
                          ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Escalating…</>
                          : histories[alert.request_id]?.count ? "Escalate again" : "Escalate"}
                      </button>
                    </div>
                    {/* Always present, so screen readers announce the text when it arrives */}
                    <div role="status">
                      {outcomes[alert.request_id]?.ok && (
                        <p className="rounded border border-ok/40 bg-ok/10 px-3 py-2 text-sm text-ok">
                          {outcomes[alert.request_id].text}
                        </p>
                      )}
                    </div>
                    {outcomes[alert.request_id]?.ok === false && (
                      <p role="alert" className="ui-error">
                        <AlertOctagon className="h-4 w-4 shrink-0" aria-hidden="true" />{outcomes[alert.request_id].text}
                      </p>
                    )}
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
