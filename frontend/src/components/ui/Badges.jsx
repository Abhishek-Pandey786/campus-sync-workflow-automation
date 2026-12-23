import { AlertCircle, ArrowUpRight, CheckCircle2, Clock, XCircle } from "lucide-react";

const STATUS = {
  pending: { className: "border-warn/40 bg-warn/10 text-warn", icon: Clock },
  in_progress: { className: "border-navy-900/30 bg-navy-900/5 text-navy-900", icon: ArrowUpRight },
  processing: { className: "border-navy-900/30 bg-navy-900/5 text-navy-900", icon: ArrowUpRight },
  completed: { className: "border-ok/40 bg-ok/10 text-ok", icon: CheckCircle2 },
  rejected: { className: "border-bad/40 bg-bad/10 text-bad", icon: XCircle },
  cancelled: { className: "border-bad/40 bg-bad/10 text-bad", icon: XCircle },
};

const PRIORITY = {
  1: { label: "Low", text: "text-muted", dot: "bg-muted" },
  2: { label: "Medium", text: "text-warn", dot: "bg-warn" },
  3: { label: "High", text: "text-bad", dot: "bg-bad" },
};

/** Display name of a request type, e.g. "it_support" becomes "IT support" */
export function typeName(type = "") {
  if (type === "it_support") return "IT support";
  return type.charAt(0).toUpperCase() + type.slice(1).replace("_", " ");
}

export function StatusBadge({ status }) {
  const { className, icon: Icon } = STATUS[status] ?? { className: "border-line text-muted", icon: AlertCircle };
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-2 py-0.5 text-xs font-semibold capitalize ${className}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {status?.replace("_", " ")}
    </span>
  );
}

export function PriorityLabel({ priority }) {
  const config = PRIORITY[priority] ?? PRIORITY[1];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium ${config.text}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {PRIORITY[priority]?.label ?? priority}
    </span>
  );
}
