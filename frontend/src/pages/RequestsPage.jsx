import { useEffect, useState } from "react";
import RequestTable from "../components/RequestTable";
import RequestDetailDrawer from "../components/RequestDrawer";
import NewRequestModal from "../components/NewRequestModal";
import { getRequests } from "../api/requests";
import { useAuth } from "../context/AuthContext";
import { RotateCcw, ChevronLeft, ChevronRight, Plus } from "lucide-react";

const REQUEST_TYPES = ["all","certificate","hostel","it_support","library","exam","transcript"];
const STATUSES      = ["all","pending","in_progress","completed","rejected"];
const TYPE_LABELS   = { all: "All types", certificate: "Certificate", hostel: "Hostel", it_support: "IT support", library: "Library", exam: "Exam", transcript: "Transcript" };
const STATUS_LABELS = { all: "All statuses", pending: "Pending", in_progress: "In progress", completed: "Completed", rejected: "Rejected" };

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
    <div className="ui space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Service requests</p>
          <h1 className="font-display text-4xl font-bold text-navy-900">{isAdmin ? "All requests" : "My requests"}</h1>
          <p className="text-sm text-muted">
            <span role="status">{filtered.length} of {allRequests.length} request{allRequests.length !== 1 ? "s" : ""}</span>
            {" · select a row for details"}
          </p>
        </div>

        {!isAdmin && (
          <button type="button" onClick={() => setShowNewModal(true)} className="ui-btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" /> New Request
          </button>
        )}
      </div>

      {/* Filters */}
      <div role="search" className="ui-card grid grid-cols-2 items-end gap-3 p-3 sm:flex">
        <div className="col-span-2 sm:flex-1">
          <label htmlFor="filter-search" className="ui-label">Search</label>
          <input id="filter-search" type="search" value={search}
            onChange={(e) => { setSearch(e.target.value); reset(); }}
            className="ui-input" placeholder="Search by title or ID…" />
        </div>
        <div>
          <label htmlFor="filter-type" className="ui-label">Type</label>
          <select id="filter-type" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); reset(); }} className="ui-input sm:w-40">
            {REQUEST_TYPES.map((t) => (
              <option key={t} value={t}>{TYPE_LABELS[t]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="filter-status" className="ui-label">Status</label>
          <select id="filter-status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); reset(); }} className="ui-input sm:w-40">
            {STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>
        </div>
        <button type="button" onClick={() => { setSearch(""); setTypeFilter("all"); setStatusFilter("all"); reset(); }} className="ui-btn-secondary col-span-2">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset
        </button>
      </div>

      {/* Table */}
      <div className="ui-card overflow-hidden">
        <RequestTable requests={paginated} loading={loading} onRowClick={setSelected} />
        {totalPages > 1 && (
          <nav aria-label="Pagination" className="flex items-center justify-between gap-3 p-3">
            <p className="text-sm text-muted">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="ui-btn-secondary">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Prev
              </button>
              <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="ui-btn-secondary">
                Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </nav>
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
