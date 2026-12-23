import { useState } from "react";
import { createRequest } from "../api/requests";
import { X, AlertCircle, Loader2, CheckCircle2 } from "lucide-react";
import Dialog from "./ui/Dialog";

const REQUEST_TYPES = [
  { value: "certificate", label: "Certificate" },
  { value: "hostel",      label: "Hostel" },
  { value: "it_support",  label: "IT Support" },
  { value: "library",     label: "Library" },
  { value: "exam",        label: "Exam" },
  { value: "transcript",  label: "Transcript" },
];

const PRIORITIES = [
  { value: 1, label: "Low" },
  { value: 2, label: "Medium" },
  { value: 3, label: "High" },
];

export default function NewRequestModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    request_type: "certificate",
    title:        "",
    description:  "",
    priority:     2,
  });
  const [loading, setLoading]   = useState(false);
  const [success, setSuccess]   = useState(false);
  const [error, setError]       = useState(null);

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { setError("Please enter a request title."); return; }
    setLoading(true); setError(null);
    try {
      const created = await createRequest({ ...form, priority: Number(form.priority) });
      setSuccess(true);
      setTimeout(() => { onCreated?.(created); onClose(); }, 1400);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(Array.isArray(detail) ? detail[0]?.msg : (detail ?? "Failed to create request."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog labelledBy="new-request-title" onClose={onClose}>
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div>
          <h2 id="new-request-title" className="font-display text-2xl font-bold text-navy-900">New service request</h2>
          <p className="text-sm text-muted">Submit a request to the admin office</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="ui-icon-btn">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {success ? (
        <div role="status" className="flex flex-col items-center gap-2 px-5 py-14 text-center">
          <CheckCircle2 className="h-10 w-10 text-ok" aria-hidden="true" />
          <p className="text-lg font-semibold text-navy-900">Request submitted</p>
          <p className="text-sm text-muted">Your request has been created and is pending review.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-5">
          {error && (
            <div role="alert" className="ui-error">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </div>
          )}

          <div>
            <label htmlFor="new-type" className="ui-label">Request type</label>
            <select id="new-type" value={form.request_type} onChange={(e) => set("request_type", e.target.value)} className="ui-input">
              {REQUEST_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="new-title" className="ui-label">Title</label>
            <input id="new-title" type="text" value={form.title} onChange={(e) => set("title", e.target.value)}
              className="ui-input" placeholder="e.g. Bonafide Certificate for Visa Application"
              maxLength={200} required />
          </div>

          <div>
            <label htmlFor="new-description" className="ui-label">
              Description <span className="font-normal text-muted">(optional)</span>
            </label>
            <textarea id="new-description" value={form.description} onChange={(e) => set("description", e.target.value)}
              className="ui-input resize-none" rows={3} placeholder="Provide any additional details or context..." />
          </div>

          <fieldset>
            <legend className="ui-label">Priority</legend>
            <div className="grid grid-cols-3 gap-2">
              {PRIORITIES.map((p) => (
                <label key={p.value} className="ui-choice">
                  <input type="radio" name="priority" className="sr-only" checked={form.priority === p.value}
                    onChange={() => set("priority", p.value)} />
                  {p.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="ui-btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={loading} className="ui-btn-primary flex-1">
              {loading
                ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Submitting…</>
                : "Submit request"}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
