import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileSpreadsheet,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { bulkUploadApi } from "../utils/api";
import { cn } from "../lib/utils";

/**
 * Recovery banner for bulk-upload jobs.
 *
 * The status page used to be reachable only via in-tab router state, so leaving the
 * page orphaned the job. This banner lists the company's recent bulk jobs (from the
 * server, keyed on company id) and links each to the URL-addressable status page, so a
 * seller can always get back to an in-flight or finished job instead of re-uploading.
 *
 * It is intentionally fail-safe: any error just hides the banner — it must never break
 * Seller Hub.
 */
const POLL_MS = 10000;
const PREVIEW_COUNT = 2;

function statusMeta(job) {
  switch (job.status) {
    case "completed":
      return {
        label: "Ready",
        cls: "bg-emerald-100 text-emerald-800",
        Icon: CheckCircle2,
      };
    case "completed_with_errors":
      return {
        label: "Finished with issues",
        cls: "bg-amber-100 text-amber-800",
        Icon: AlertTriangle,
      };
    case "failed":
      return {
        label: "Failed",
        cls: "bg-red-100 text-red-800",
        Icon: AlertTriangle,
      };
    default:
      return {
        label: "Processing",
        cls: "bg-[#FCE7F3] text-[#C64091]",
        Icon: Loader2,
      };
  }
}

function relativeTime(value) {
  if (!value) return "";
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return "";
  const diffSec = Math.round((Date.now() - then) / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  return `${diffDay}d ago`;
}

export default function BulkUploadJobsBanner() {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const { data } = await bulkUploadApi.getMyBulkUploads();
        if (cancelled) return;
        const list = Array.isArray(data?.jobs) ? data.jobs : [];
        setJobs(list);
        setLoaded(true);

        // Keep polling only while something is still processing.
        const anyProcessing = list.some((j) => j.status === "processing");
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        if (anyProcessing && !cancelled) {
          timerRef.current = setTimeout(load, POLL_MS);
        }
      } catch {
        // Fail-safe: never surface an error here.
        if (!cancelled) setLoaded(true);
      }
    };

    void load();
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Show only jobs from the last few days, newest first, capped — and only those we can
  // actually reopen (need a webhook id).
  const visible = jobs.filter((j) => j.webhook_id);

  if (!loaded || visible.length === 0) return null;

  // Files still being processed always show; the rest wait behind "Show all".
  const running = visible.filter((j) => j.status === "processing").length;
  const shown = showAll ? visible : visible.slice(0, Math.max(PREVIEW_COUNT, running));

  const resume = (job) => {
    void navigate(`/bulkupload/status/${job.webhook_id}`, {
      state: {
        webhookId: job.webhook_id,
        jobId: job.job_id,
        fileName: job.file_name,
        category: job.category,
      },
    });
  };

  return (
    <section
      className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white"
      data-testid="bulk-jobs-banner"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-[Inter] text-[15px] font-semibold text-[#0F172A]">
            Your bulk uploads
          </h2>
          <p className="mt-0.5 text-[13px] text-[#334155]">
            Resume processing or download finished files. You don&apos;t need to
            re-upload.
          </p>
        </div>
        {visible.length > shown.length || showAll ? (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            aria-expanded={showAll}
            className="flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[#E2E8F0] px-3 text-[13px] font-semibold text-[#C64091] hover:border-[#C64091]"
          >
            {showAll ? "Show less" : `Show all ${visible.length}`}
            <ChevronDown
              className={cn("h-4 w-4 transition-transform", showAll && "rotate-180")}
            />
          </button>
        ) : null}
      </div>
      <ul className="grid max-h-80 grid-cols-1 gap-px overflow-y-auto overscroll-contain bg-[#E2E8F0] md:grid-cols-2">
        {shown.map((job) => {
            const { label, cls, Icon } = statusMeta(job);
            const processing = job.status === "processing";
            return (
            <li key={job.webhook_id} className="min-w-0 bg-white md:last:odd:col-span-2">
              <button
                type="button"
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#FEF7FC]"
                onClick={() => resume(job)}
                data-testid="bulk-job-row"
              >
                <FileSpreadsheet className="h-5 w-5 shrink-0 text-[#C64091]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#0F172A]">
                    {job.file_name || job.category || "Bulk upload"}
                  </p>
                  <p className="truncate text-[12.5px] text-[#334155]">
                    {job.category ? `${job.category} · ` : ""}
                    {relativeTime(job.submitted_at || job.created_at)}
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium shrink-0",
                    cls,
                  )}
                >
                  <Icon
                    className={cn("h-3.5 w-3.5", processing && "animate-spin")}
                  />
                  {label}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#334155]" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
