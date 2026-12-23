import { useEffect, useState } from "react";
import RequestTable from "../components/RequestTable";
import RequestDetailDrawer from "../components/RequestDrawer";
import NewRequestModal from "../components/NewRequestModal";
import { getRequests } from "../api/requests";
import { useAuth } from "../context/AuthContext";
import {
  FileText, Search, Filter, RotateCcw,
  ChevronLeft, ChevronRight, Plus,
} from "lucide-react";

const REQUEST_TYPES = ["all","certificate","hostel","it_support","library","exam","transcript"];
const STATUSES      = ["all","pending","in_progress","completed","rejected"];

// ──────────────────────────────────────────────────────────────────────────────
// Main Page
// ──────────────────────────────────────────────────────────────────────────────
export default function RequestsPage() {
  const { isAdmin, user } = useAuth();
  const [allRequests, setAllRequests] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [search, setSearch]           = useState("");
  const [typeFilter, setTypeFilter]   = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage]               = useState(1);
  const [selected, setSelected]       = useState(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const PAGE_SIZE = 20;

  const fetchRequests = () => {
    setLoading(true);
    getRequests({ limit: 1000 })
      .then((data) => setAllRequests(Array.isArray(data) ? data : (data?.items ?? [])))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchRequests(); }, []);

  const filtered = allRequests.filter((r) => {
    if (typeFilter !== "all" && r.request_type !== typeFilter) return false;
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (search && !r.title?.toLowerCase().includes(search.toLowerCase()) && !String(r.id).includes(search)) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const reset      = () => setPage(1);

  const handleCreated = () => { fetchRequests(); setShowNewModal(false); };

  const handleActionDone = () => {
    fetchRequests();
    // Update the selected request in the drawer too
    if (selected) {
      getRequests({ limit: 1000 }).then((data) => {
        const list = Array.isArray(data) ? data : (data?.items ?? []);
        const updated = list.find((r) => r.id === selected.id);
        if (updated) setSelected(updated);
      }).catch(() => {});
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div className="page-header">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-primary-500/15 flex items-center justify-center">
              <FileText className="w-5 h-5 text-primary-400" />
            </div>
            <div>
              <h1>{isAdmin ? "Service Requests" : "My Requests"}</h1>
              <p>
                {filtered.length} of {allRequests.length} request{allRequests.length !== 1 ? "s" : ""}
                <span className="text-slate-600 ml-2">· click a row for details</span>
              </p>
            </div>
          </div>
        </div>

        {!isAdmin && (
          <button onClick={() => setShowNewModal(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> New Request
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="label">Search</label>
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input type="text" value={search}
                onChange={(e) => { setSearch(e.target.value); reset(); }}
                className="input-field pl-10" placeholder="Search by title or ID…" />
            </div>
          </div>
          <div>
            <label className="label flex items-center gap-1.5"><Filter className="w-3 h-3" /> Type</label>
            <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); reset(); }} className="input-field">
              {REQUEST_TYPES.map((t) => (
                <option key={t} value={t}>{t === "all" ? "All Types" : t.replace("_", " ")}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label flex items-center gap-1.5"><Filter className="w-3 h-3" /> Status</label>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); reset(); }} className="input-field">
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s === "all" ? "All Statuses" : s.replace("_"," ")}</option>
              ))}
            </select>
          </div>
          <button onClick={() => { setSearch(""); setTypeFilter("all"); setStatusFilter("all"); reset(); }} className="btn-secondary">
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <RequestTable requests={paginated} loading={loading} onRowClick={setSelected} />
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-5 pt-5 border-t border-white/[0.06]">
            <p className="text-sm text-slate-500">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="btn-secondary text-sm px-3 py-1.5">
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="btn-secondary text-sm px-3 py-1.5">
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail drawer */}
      {selected && (
        <RequestDetailDrawer
          request={selected}
          onClose={() => setSelected(null)}
          isAdmin={isAdmin}
          adminId={user?.id}
          onRefresh={handleActionDone}
        />
      )}

      {/* New request modal */}
      {showNewModal && (
        <NewRequestModal
          onClose={() => setShowNewModal(false)}
          onCreated={handleCreated}
        />
      )}
    </div>
  );
}
