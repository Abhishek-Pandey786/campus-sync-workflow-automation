import { useEffect, useRef, useState } from "react";
import {
  X, ClipboardList, UserCheck, ShieldCheck, ThumbsUp, Cog, PartyPopper,
  ArrowRight, XCircle, Loader2, AlertCircle,
} from "lucide-react";
import { getRequest } from "../api/requests";
import { getWorkflowLogs, assignRequest, advanceStage, rejectRequest } from "../api/workflows";
import Dialog from "./ui/Dialog";
import { PriorityLabel, StatusBadge, typeName } from "./ui/Badges";

const STAGE_ICONS = {
  created:   ClipboardList,
  assigned:  UserCheck,
  verified:  ShieldCheck,
  approved:  ThumbsUp,
  processed: Cog,
  completed: PartyPopper,
};

const STAGE_ORDER = ["created","assigned","verified","approved","processed","completed"];

// ──────────────────────────────────────────────────────────────────────────────
// Admin Action Panel  (Assign / Advance / Reject)
// ──────────────────────────────────────────────────────────────────────────────
function AdminActions({ request, adminId, onActionDone }) {
  const [busy, setBusy]         = useState(null); // 'assign' | 'advance' | 'reject'
  const [rejectNote, setRejectNote] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [msg, setMsg]           = useState(null);
  const [err, setErr]           = useState(null);
  const noteRef = useRef(null);

  useEffect(() => { if (showReject) noteRef.current?.focus(); }, [showReject]);

  const isDone = ["completed","rejected"].includes(request?.status);

  const flash = (text, isErr = false) => {
    // The API's request numbers carry a fixed year (REQ-2024-…); show the list's ID instead
    const m = String(text).replace(/REQ-\d{4}-\d+/g, `#${request.id}`);
    if (isErr) setErr(m); else setMsg(m);
    setTimeout(() => { setMsg(null); setErr(null); }, 3000);
  };

  const doAssign = async () => {
    setBusy("assign");
    try {
      const res = await assignRequest(request.id, adminId);
      flash(`✓ ${res.message}`);
      onActionDone();
    } catch (e) {
      flash(e.response?.data?.detail ?? "Assign failed", true);
    } finally { setBusy(null); }
  };

  const doAdvance = async () => {
    setBusy("advance");
    try {
      const res = await advanceStage(request.id, "Advanced by admin");
      flash(`✓ ${res.message}`);
      onActionDone();
    } catch (e) {
      flash(e.response?.data?.detail ?? "Advance failed", true);
    } finally { setBusy(null); }
  };

  const doReject = async () => {
    if (!rejectNote.trim()) { setErr("Enter a rejection reason."); return; }
    setBusy("reject");
    try {
      const res = await rejectRequest(request.id, rejectNote);
      flash(`✓ ${res.message}`);
      setShowReject(false);
      onActionDone();
    } catch (e) {
      flash(e.response?.data?.detail ?? "Reject failed", true);
    } finally { setBusy(null); }
  };

  if (isDone) return null;

  const nextStage = STAGE_ORDER[STAGE_ORDER.indexOf(request.current_stage) + 1];

  return (
    <div className="mt-6 space-y-3">
      <h3 className="ui-heading">Admin actions</h3>

      {msg && <p role="status" className="rounded border border-ok/40 bg-ok/10 px-3 py-2 text-sm text-ok">{msg}</p>}
      {err && (
        <p role="alert" className="ui-error">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />{err}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {/* Assign to me (only if not yet assigned) */}
        {request.current_stage === "created" && (
          <button type="button" onClick={doAssign} disabled={!!busy} className="ui-btn-primary">
            {busy === "assign"
              ? <><Loader2 className="h-4 w-4 animate-spin" />Assigning…</>
              : <><UserCheck className="h-4 w-4" />Assign to Me</>}
          </button>
        )}

        {/* Advance stage */}
        {request.current_stage !== "created" && nextStage && (
          <button type="button" onClick={doAdvance} disabled={!!busy} className="ui-btn-primary">
            {busy === "advance"
              ? <><Loader2 className="h-4 w-4 animate-spin" />Advancing…</>
              : <><ArrowRight className="h-4 w-4" /><span>Advance to <span className="capitalize">{nextStage}</span></span></>}
          </button>
        )}

        {/* Reject */}
        {!showReject && (
          <button type="button" onClick={() => setShowReject(true)} disabled={!!busy} className="ui-btn-danger">
            <XCircle className="h-4 w-4" /> Reject
          </button>
        )}
      </div>

      {/* Reject reason input */}
      {showReject && (
        <div className="space-y-2 pt-1">
          <label htmlFor="reject-note" className="ui-label">Reason for rejection</label>
          <textarea
            id="reject-note"
            ref={noteRef}
            className="ui-input resize-none"
            rows={2}
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="button" onClick={doReject} disabled={!!busy} className="ui-btn-danger">
              {busy === "reject"
                ? <><Loader2 className="h-4 w-4 animate-spin" />Rejecting…</>
                : <><XCircle className="h-4 w-4" />Confirm Reject</>}
            </button>
            <button type="button" onClick={() => { setShowReject(false); setRejectNote(""); }} className="ui-btn-secondary">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// Stage progress
// ──────────────────────────────────────────────────────────────────────────────
function StagePipeline({ current }) {
  const idx = STAGE_ORDER.indexOf(current);
  return (
    <ol aria-label="Workflow stages" className="mb-6 grid grid-cols-3 gap-x-1.5 gap-y-3 sm:grid-cols-6">
      {STAGE_ORDER.map((stage, i) => (
        <li
          key={stage}
          aria-current={i === idx ? "step" : undefined}
          className={`border-t-4 pt-1.5 text-xs capitalize ${
            i === idx ? "border-gold-400 font-semibold text-navy-900"
              : i < idx ? "border-navy-900 text-navy-900"
              : "border-line text-muted"
          }`}
        >
          {stage}
        </li>
      ))}
    </ol>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// Detail Drawer
// ──────────────────────────────────────────────────────────────────────────────
export default function RequestDetailDrawer({ request: initRequest, onClose, isAdmin, adminId, onRefresh }) {
  const [request, setRequest] = useState(initRequest);
  const [logs, setLogs]       = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = (req) => {
    setLoading(true);
    getWorkflowLogs(req.id)
      .then((data) => setLogs(Array.isArray(data) ? data : (data?.logs ?? [])))
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!request) return;
    loadLogs(request);
  }, [request?.id]);

  const handleActionDone = async () => {
    // Refresh the parent list
    onRefresh();
    // Re-fetch this request's latest state to avoid stale closure bugs
    try {
      const updatedReq = await getRequest(request.id);
      setRequest(updatedReq);
      loadLogs(updatedReq);
    } catch (e) {
      console.error("Failed to re-fetch request details:", e);
      loadLogs(request);
    }
  };

  if (!request) return null;

  return (
    <Dialog variant="drawer" labelledBy="drawer-title" onClose={onClose}>
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-paper px-5 py-4">
        <div className="min-w-0">
          <h2 id="drawer-title" className="font-display text-2xl font-bold text-navy-900">
            Request #{request.id}
          </h2>
          <p className="break-words text-sm text-muted">
            {typeName(request.request_type)} · {request.title}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="ui-icon-btn">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="px-5 py-5">
        <StagePipeline current={request.current_stage} />

        <dl className="grid grid-cols-2 border-l border-t border-line">
          {[
            ["Status", <StatusBadge status={request.status} />],
            ["Priority", <PriorityLabel priority={request.priority} />],
            ["Created", request.created_at ? new Date(request.created_at).toLocaleString() : "—"],
            ["Assigned", request.assigned_at ? new Date(request.assigned_at).toLocaleString() : "Not assigned"],
          ].map(([label, value]) => (
            <div key={label} className="border-b border-r border-line p-3">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-1 text-sm font-medium">{value}</dd>
            </div>
          ))}
        </dl>

        {request.description && (
          <div className="mt-4">
            <h3 className="ui-heading">Description</h3>
            <p className="mt-1 break-words text-sm leading-relaxed">{request.description}</p>
          </div>
        )}

        {isAdmin && (
          <AdminActions request={request} adminId={adminId} onActionDone={handleActionDone} />
        )}

        <div className="mt-6">
          <h3 className="ui-heading mb-3">Workflow timeline</h3>
          {loading ? (
            <div role="status" aria-label="Loading history" className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded bg-line/50 motion-reduce:animate-none" />
              ))}
            </div>
          ) : logs.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No workflow activity yet.</p>
          ) : (
            <ol className="ml-3 space-y-4 border-l-2 border-line pl-5">
              {logs.map((log, idx) => {
                const StageIcon = STAGE_ICONS[log.stage] || ClipboardList;
                return (
                  <li key={log.id ?? idx} className="relative">
                    <span aria-hidden="true" className="absolute -left-[2.1rem] top-0 flex h-6 w-6 items-center justify-center rounded-full border border-line bg-cream">
                      <StageIcon className="h-3 w-3 text-navy-900" />
                    </span>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-navy-900">{log.action}</p>
                      {log.handler_name && <span className="whitespace-nowrap text-xs text-muted">{log.handler_name}</span>}
                    </div>
                    {log.notes && <p className="mt-0.5 break-words text-sm">{log.notes}</p>}
                    <p className="mt-0.5 text-xs text-muted">
                      {log.created_at ? new Date(log.created_at).toLocaleString() : ""}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </Dialog>
  );
}
