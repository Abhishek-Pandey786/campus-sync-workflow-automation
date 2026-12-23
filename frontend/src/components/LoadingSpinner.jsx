import { Loader2 } from "lucide-react";

export default function LoadingSpinner({ text = "Loading…" }) {
  return (
    <div role="status" className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
      <Loader2 className="h-6 w-6 animate-spin text-navy-900 motion-reduce:animate-none" aria-hidden="true" />
      <p className="text-sm text-muted">{text}</p>
    </div>
  );
}
