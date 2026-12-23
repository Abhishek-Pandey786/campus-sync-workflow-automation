import { PriorityLabel, StatusBadge } from "./ui/Badges";

const typeName = (req) => req.request_type?.replace("_", " ");

export default function RequestTable({ requests, loading, onRowClick }) {
  // Skeleton on first load only: a refresh keeps the rows, so focus can return to them
  if (loading && !requests?.length) {
    return (
      <div role="status" aria-label="Loading requests" className="space-y-2 p-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-11 animate-pulse rounded bg-line/50 motion-reduce:animate-none" />
        ))}
      </div>
    );
  }

  if (!requests?.length) {
    return (
      <div className="px-4 py-14 text-center">
        <p className="font-semibold text-navy-900">No requests to show</p>
        <p className="mt-1 text-sm text-muted">No requests match your current filters.</p>
      </div>
    );
  }

  // Focus the row's button first, so closing the drawer can return focus there
  const open = (event, req) => {
    event.currentTarget.querySelector("button").focus();
    onRowClick?.(req);
  };

  return (
    <div className="overflow-x-auto">
      <table className="ui-table">
        <thead>
          <tr>
            <th scope="col" className="hidden sm:table-cell">ID</th>
            <th scope="col" className="hidden md:table-cell">Type</th>
            <th scope="col">Title</th>
            <th scope="col" className="hidden sm:table-cell">Priority</th>
            <th scope="col">Status</th>
            <th scope="col" className="hidden md:table-cell">Created</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((req) => (
            <tr key={req.id} onClick={(e) => open(e, req)}>
              <td className="hidden tabular-nums text-muted sm:table-cell">#{req.id}</td>
              <td className="hidden capitalize md:table-cell">{typeName(req)}</td>
              <td className="w-full max-w-0">
                {/* A click on this button reaches the row's handler */}
                <button type="button" className="block w-full truncate rounded text-left font-medium text-navy-900">
                  {req.title}
                </button>
                <span className="block truncate text-xs capitalize text-muted md:hidden">{typeName(req)}</span>
              </td>
              <td className="hidden sm:table-cell"><PriorityLabel priority={req.priority} /></td>
              <td><StatusBadge status={req.status} /></td>
              <td className="hidden whitespace-nowrap tabular-nums text-muted md:table-cell">
                {req.created_at ? new Date(req.created_at).toLocaleDateString() : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
