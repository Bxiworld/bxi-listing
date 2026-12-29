import React, { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Loader2,
  Mail,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { ListingChoicePage } from '../components/ListingChoice';
import { ERROR_BOX, FormCard, OUTLINE_BUTTON, PRIMARY_BUTTON } from '../components/ListingFormParts';
import { getStepCategoryName } from '../components/ProductStepLayout';
import { Button } from '../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { FilePick } from '../components/VoucherStoreFields';
import { cn } from '../lib/utils';
import { bulkUploadApi } from '../utils/api';

function formatValidationError(err) {
  if (err == null) return '';
  if (typeof err === 'string') return err;
  if (typeof err === 'object') {
    return (
      err.message ||
      err.error ||
      err.msg ||
      [err.row, err.field, err.detail].filter(Boolean).join(' — ') ||
      JSON.stringify(err)
    );
  }
  return String(err);
}

const POLL_MS = 5000;

const STEP_STATUS = {
  complete: { label: 'Done', className: 'bg-[#DCFCE7] text-[#15803D]' },
  active: { label: 'In progress', className: 'bg-[#FCE7F3] text-[#A03375]' },
  // The seller has something to do, nothing is running.
  todo: { label: 'Your turn', className: 'bg-[#C64091] text-white' },
  error: { label: 'Needs attention', className: 'bg-[#FEF3C7] text-[#92400E]' },
  upcoming: { label: 'Waiting', className: 'border border-[#E2E8F0] bg-white text-[#334155]' },
};
const RAIL = {
  complete: 'bg-[#15803D]',
  active: 'bg-[#C64091] animate-pulse motion-reduce:animate-none',
  todo: 'bg-[#C64091]',
  error: 'bg-[#F59E0B]',
  upcoming: 'bg-[#E2E8F0]',
};

const ProgressCard = ({ steps, fileName, jobId }) => {
  const doneCount = steps.filter((step) => step.status === 'complete').length;
  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5" aria-label="Progress">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#DCFCE7] text-[#15803D]">
          <FileSpreadsheet className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-all text-sm font-semibold text-[#0F172A]">{fileName || 'Your file'}</p>
          {jobId && <p className="break-all text-[13px] text-[#334155]">Job ID: {jobId}</p>}
        </div>
        <p className="shrink-0 text-[13px] font-semibold text-[#0F172A]">
          {doneCount} of {steps.length} done
        </p>
      </div>
      <ol className="mt-4 flex gap-2">
        {steps.map((step) => (
          <li key={step.label} className="min-w-0 flex-1" aria-current={step.status === 'active' ? 'step' : undefined}>
            <span aria-hidden className={cn('block h-1.5 rounded-full', RAIL[step.status])} />
            <span className="mt-2 block text-xs font-medium leading-4 text-[#0F172A] sm:text-[13px]">
              {step.label}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
};

const StepCard = ({ number, title, status, ...card }) => (
  <FormCard
    {...card}
    title={
      <>
        <span className="block text-[13px] font-semibold text-[#A03375]">Step {number}</span>
        {title}
      </>
    }
    aside={
      <span
        className={cn(
          'whitespace-nowrap rounded-md px-2 text-xs font-semibold leading-6',
          STEP_STATUS[status].className,
        )}
      >
        {STEP_STATUS[status].label}
      </span>
    }
  />
);

const RowsChecked = ({ meta }) => {
  const facts = [
    meta?.validatedRows != null && `Rows checked: ${meta.validatedRows}`,
    meta?.totalRows != null && `Total rows: ${meta.totalRows}`,
  ].filter(Boolean);
  return facts.length > 0 && <p className="text-[13px] text-[#334155]">{facts.join(' · ')}</p>;
};

const Spinner = () => <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />;

export default function BulkUploadProcessing() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const state = location.state;

  const jobId = state?.jobId;
  // Prefer router state (fast path after upload); fall back to the URL param so a
  // refresh / shared link / "come back later" still recovers the job by webhook id.
  const webhookId = state?.webhookId || params?.webhookId || null;
  const storeResponse = state?.storeResponse;
  // Opened from a link: the name and the category come from the seller's own job list.
  const [savedJob, setSavedJob] = useState(null);
  const fileName = state?.fileName || savedJob?.file_name;
  const category = state?.category || savedJob?.category || 'product';
  const categoryLabel = category === 'product' ? '' : getStepCategoryName(category);

  const [processingPayload, setProcessingPayload] = useState(null);
  const [pollError, setPollError] = useState(null);
  const [registerError, setRegisterError] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const createSentRef = useRef(false);

  const [correctedFile, setCorrectedFile] = useState(null);
  const [correctedUploading, setCorrectedUploading] = useState(false);
  const [correctedValidationErrors, setCorrectedValidationErrors] = useState([]);
  const [correctedUploadOk, setCorrectedUploadOk] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewDone, setReviewDone] = useState(false);
  const [validationMeta, setValidationMeta] = useState(null);
  const [issuesModalOpen, setIssuesModalOpen] = useState(false);

  const hasTracking = Boolean(webhookId || jobId);

  useEffect(() => {
    if (!storeResponse?._id) return;
    // Ref alone is not enough under React Strict Mode (remount resets ref) — dedupe per file row id.
    const dedupeKey =
      typeof sessionStorage !== 'undefined'
        ? `bxi_bulk_create_company_${storeResponse._id}`
        : null;
    if (dedupeKey && sessionStorage.getItem(dedupeKey)) return;
    if (createSentRef.current) return;
    createSentRef.current = true;
    if (dedupeKey) sessionStorage.setItem(dedupeKey, '1');
    bulkUploadApi
      .createCompanyUpload(storeResponse)
      .catch((err) => {
        createSentRef.current = false;
        if (dedupeKey) sessionStorage.removeItem(dedupeKey);
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          'Could not register upload with your company profile.';
        setRegisterError(msg);
      });
  }, [storeResponse]);

  useEffect(() => {
    if (!hasTracking) return undefined;

    let cancelled = false;
    let intervalId = null;

    const poll = async () => {
      try {
        const body = webhookId
          ? { webhook_id: webhookId }
          : { job_id: jobId };
        const { data } = await bulkUploadApi.checkProcessingStatus(body);
        if (cancelled) return;
        setProcessingPayload(data);
        setPollError(null);

        const done =
          data?.can_proceed === true ||
          data?.needs_retry === true ||
          data?.status === 'completed_with_errors' ||
          (data?.processing_complete && data?.can_proceed !== true);
        if (done && intervalId != null) {
          window.clearInterval(intervalId);
          intervalId = null;
        }
      } catch (err) {
        if (cancelled) return;
        setPollError(
          err?.response?.data?.message ||
          err?.message ||
          'Could not check processing status.',
        );
      }
    };

    void poll();
    intervalId = window.setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      if (intervalId != null) window.clearInterval(intervalId);
    };
  }, [hasTracking, webhookId, jobId]);

  useEffect(() => {
    if (state?.category || !webhookId) return undefined;
    let cancelled = false;
    bulkUploadApi
      .getMyBulkUploads()
      .then(({ data }) => {
        const jobs = data?.jobs ?? [];
        if (!cancelled) setSavedJob(jobs.find((job) => job.webhook_id === webhookId) ?? null);
      })
      .catch(() => {
        // The page still shows the progress without them.
      });
    return () => {
      cancelled = true;
    };
  }, [state?.category, webhookId]);

  const isComplete = processingPayload?.can_proceed === true;
  const isFailed = processingPayload?.needs_retry === true;
  const completedWithIssues =
    processingPayload?.status === 'completed_with_errors' ||
    (processingPayload?.processing_complete && !isComplete && !isFailed);

  const showCorrectedUpload =
    Boolean(webhookId) &&
    !isFailed &&
    (isComplete ||
      (completedWithIssues && Boolean(processingPayload?.download_url)));

  useEffect(() => {
    if (!webhookId || !showCorrectedUpload) return undefined;
    let cancelled = false;
    const syncLinkAndErrors = async () => {
      try {
        await bulkUploadApi.fetchCompanyUpload();
      } catch {
        /* best-effort: row may already be linked */
      }
      if (cancelled) return;
      try {
        const { data } = await bulkUploadApi.getBulkValidationErrors(webhookId);
        if (cancelled || !data?.hasErrors) return;
        const list = data.validationErrors || [];
        if (list.length) setCorrectedValidationErrors(list);
      } catch {
        /* ignore */
      }
    };
    void syncLinkAndErrors();
    return () => {
      cancelled = true;
    };
  }, [webhookId, showCorrectedUpload]);

  const handleDownloadProcessed = async () => {
    if (downloading) return;
    // Need a webhook id to use the backend proxy. Fall back to opening the raw URL.
    if (!webhookId) {
      if (processingPayload?.download_url) {
        window.open(processingPayload.download_url, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    setDownloading(true);
    try {
      const res = await bulkUploadApi.downloadProcessedFile(webhookId);
      const blob = res.data;
      const contentType = res.headers?.['content-type'] || '';

      // The proxy returns JSON (200/202) when the file is still processing or errored.
      if (contentType.includes('application/json')) {
        let message = 'Could not download the file. Please try again.';
        try {
          message = JSON.parse(await blob.text())?.message || message;
        } catch {
          /* ignore parse error */
        }
        toast.error(message);
        return;
      }

      // Derive a filename from Content-Disposition, else from the AI URL, else default.
      let fileName = 'bulk-upload-output.xlsx';
      const cd = res.headers?.['content-disposition'] || '';
      const match = /filename\*?=(?:UTF-8'')?["']?([^"';]+)/i.exec(cd);
      if (match) {
        try {
          fileName = decodeURIComponent(match[1]);
        } catch {
          fileName = match[1];
        }
      } else if (processingPayload?.download_url) {
        try {
          fileName =
            new window.URL(processingPayload.download_url).pathname.split('/').pop() || fileName;
        } catch {
          /* keep default */
        }
      }

      const objectUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(objectUrl);
    } catch (err) {
      // With responseType:'blob', error bodies arrive as Blobs — read them back to JSON.
      let message = err?.message || 'Download failed. Please try again.';
      const data = err?.response?.data;
      if (data instanceof window.Blob) {
        try {
          message = JSON.parse(await data.text())?.message || message;
        } catch {
          /* ignore */
        }
      } else if (data?.message) {
        message = data.message;
      }
      // Safety net: if the proxy is unavailable (e.g. backend not yet updated) but we
      // still have the direct link, open it so the user isn't completely blocked.
      if (processingPayload?.download_url) {
        toast.message('Opening the file in a new tab…', { description: message });
        window.open(processingPayload.download_url, '_blank', 'noopener,noreferrer');
      } else {
        toast.error(message);
      }
    } finally {
      setDownloading(false);
    }
  };

  const handleSendForReview = async () => {
    if (submittingReview || reviewDone) return;
    if (!webhookId) {
      toast.error('Missing job reference. Please reopen this job from Seller Hub.');
      return;
    }
    setSubmittingReview(true);
    try {
      const { data } = await bulkUploadApi.createProductsFromBulk(category, webhookId);
      if (data?.success) {
        setReviewDone(true);
        toast.success(
          data?.alreadySubmitted
            ? 'Already submitted for admin review.'
            : `Sent for admin review${data?.insertedCount ? ` (${data.insertedCount} product${data.insertedCount === 1 ? '' : 's'})` : ''}.`,
        );
        setTimeout(() => navigate('/sellerhub'), 1200);
      } else {
        toast.error(data?.message || 'Could not submit products. Please try again.');
      }
    } catch (err) {
      const res = err?.response?.data;
      const errors = res?.errors;
      if (Array.isArray(errors) && errors.length > 0) {
        // Re-validation found issues — surface them like the validation step does.
        setCorrectedValidationErrors(errors);
        setCorrectedUploadOk(false);
        setIssuesModalOpen(true);
        toast.error(res.message || `Found ${errors.length} issue(s). Please re-check the file.`);
      } else {
        toast.error(res?.message || err?.message || 'Could not submit products.');
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleCorrectedFile = (f) => {
    if (!f) return;
    const ok =
      f.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      f.type === 'application/vnd.ms-excel' ||
      /\.(xlsx|xls)$/i.test(f.name);
    if (!ok) {
      toast.error('Please choose an Excel file (.xlsx or .xls)');
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      toast.error('File must be 10MB or smaller');
      return;
    }
    setCorrectedFile(f);
    setCorrectedUploadOk(false);
    setCorrectedValidationErrors([]);
    setValidationMeta(null);
    setIssuesModalOpen(false);
  };

  const submitCorrectedFile = async () => {
    if (!correctedFile || !webhookId) {
      toast.error('Select a file first');
      return;
    }
    setCorrectedUploading(true);
    setCorrectedValidationErrors([]);
    setCorrectedUploadOk(false);
    setValidationMeta(null);
    setIssuesModalOpen(false);
    try {
      try {
        await bulkUploadApi.fetchCompanyUpload();
      } catch {
        /* ensure bulk_upload_files.webhook_response_id is set when possible */
      }
      const formData = new window.FormData();
      formData.append('file', correctedFile);
      formData.append('webhook_id', webhookId);
      formData.append('category', category);
      const { data } = await bulkUploadApi.uploadCorrectedBulkFile(formData);
      if (data?.file_Uploaded) {
        setCorrectedUploadOk(true);
        setCorrectedValidationErrors([]);
        setIssuesModalOpen(false);
        setValidationMeta({
          totalRows: data.totalRows,
          validatedRows: data.validatedRows,
        });
        toast.success(data.message || 'File passed validation and was saved.');
      }
    } catch (err) {
      const res = err?.response?.data;
      const errors = res?.errors;
      if (Array.isArray(errors) && errors.length > 0) {
        setCorrectedValidationErrors(errors);
        setIssuesModalOpen(true);
        setValidationMeta({
          totalRows: res.totalRows,
          validatedRows: res.validatedRows,
        });
        toast.error(res.message || `Validation found ${errors.length} issue(s).`);
      } else {
        toast.error(res?.message || err?.message || 'Upload failed');
      }
    } finally {
      setCorrectedUploading(false);
    }
  };

  // Only bail when there's nothing to track at all. A URL-only load (no router state
  // but a :webhookId param) is valid — we recover by polling check_processing_status.
  if (!hasTracking) {
    return <Navigate to="/sellerhub" replace />;
  }

  const stillProcessing =
    hasTracking &&
    processingPayload &&
    !isComplete &&
    !isFailed &&
    !completedWithIssues &&
    processingPayload.status === 'processing';
  const showSpinner =
    !processingPayload ||
    stillProcessing ||
    (!isComplete && !isFailed && !completedWithIssues && !pollError);

  const hasDownload =
    Boolean(processingPayload?.download_url) &&
    (isComplete || completedWithIssues);

  const aiStatus = isFailed ? 'error' : showSpinner ? 'active' : 'complete';
  const outputStatus = showSpinner ? 'upcoming' : isFailed ? 'error' : 'complete';
  let checkStatus = 'upcoming';
  if (showCorrectedUpload) {
    if (correctedUploadOk) checkStatus = 'complete';
    else if (correctedUploading) checkStatus = 'active';
    else checkStatus = correctedValidationErrors.length > 0 ? 'error' : 'todo';
  }

  const headline = isComplete
    ? 'Processing complete'
    : isFailed
      ? 'Processing failed'
      : completedWithIssues
        ? 'Finished with issues'
        : 'Your file is being processed';

  return (
    <ListingChoicePage
      testId="bulk-upload-processing"
      crumb="Bulk Upload"
      title={headline}
      subtitle={[
        categoryLabel && `Bulk upload · ${categoryLabel}.`,
        showSpinner && 'You can leave this page and open it again from Seller Hub.',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4">
        <ProgressCard
          fileName={fileName}
          jobId={jobId}
          steps={[
            { label: 'Submitted', status: 'complete' },
            { label: 'AI', status: aiStatus },
            { label: 'Output', status: outputStatus },
            { label: 'Validate', status: checkStatus },
          ]}
        />

        <StepCard
          icon={CheckCircle2}
          number={1}
          title="File submitted"
          status="complete"
          desc="Your spreadsheet is saved and linked to your company profile for this bulk job."
        >
          {registerError && (
            <p role="alert" className={ERROR_BOX}>
              {registerError} You can still wait for the email notification.
            </p>
          )}
        </StepCard>

        <StepCard
          icon={Sparkles}
          number={2}
          title="AI processing"
          status={aiStatus}
          desc="Data is cleaned and transformed off-site. Status refreshes every few seconds in this tab."
        >
          <p className="break-words text-sm text-[#0F172A]" aria-live="polite">
            {processingPayload?.message || state?.initialMessage || 'Waiting for the first status update…'}
          </p>
          {pollError && (
            <p role="alert" className={ERROR_BOX}>
              {pollError}
            </p>
          )}
          {showSpinner && (
            <p className="flex items-start gap-2 text-[13px] text-[#334155]">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#C64091]" aria-hidden />
              You may also get an email when the file is ready.
            </p>
          )}
        </StepCard>

        <StepCard
          icon={Download}
          number={3}
          title="Download Excel"
          status={outputStatus}
          desc="Fix highlighted cells, then validate in the next step."
        >
          {showSpinner && (
            <p className="text-sm text-[#334155]">Unlocks when AI processing finishes.</p>
          )}
          {isFailed && (
            <>
              <p className="text-sm text-[#0F172A]">
                No output file for this run. Try uploading again or contact support.
              </p>
              <Button
                type="button"
                className={cn(PRIMARY_BUTTON, 'justify-self-start')}
                onClick={() =>
                  navigate('/productbulkupload', {
                    state: category === 'product' ? undefined : { bulkUploadCategory: category.toLowerCase() },
                  })
                }
              >
                Upload again
              </Button>
            </>
          )}
          {hasDownload && (
            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadProcessed}
              disabled={downloading}
              className={cn(OUTLINE_BUTTON, 'justify-self-start')}
            >
              {downloading ? <Spinner /> : <Download className="mr-2 h-4 w-4" aria-hidden />}
              {downloading ? 'Preparing download…' : 'Download processed file'}
            </Button>
          )}
          {(isComplete || completedWithIssues) && !hasDownload && (
            <p className="text-sm text-[#0F172A]">
              Download link not ready yet. Check your email or refresh this page.
            </p>
          )}
        </StepCard>

        <StepCard
          icon={FileCheck2}
          number={4}
          title="BXI validation"
          status={checkStatus}
          desc="Re-upload your corrected file. No second AI pass, checks run on BXI only."
        >
          {!showCorrectedUpload && (
            <p className="text-sm text-[#334155]">Unlocks when your file is ready to download.</p>
          )}
          {showCorrectedUpload && !correctedUploadOk && (
            <>
              <FilePick
                id="corrected-file"
                label="Choose Excel"
                accept=".xlsx,.xls"
                fileName={correctedFile?.name}
                disabled={correctedUploading}
                onPick={handleCorrectedFile}
                onClear={() => setCorrectedFile(null)}
              />
              <Button
                type="button"
                className={cn(PRIMARY_BUTTON, 'w-full sm:w-auto sm:justify-self-start')}
                disabled={!correctedFile || correctedUploading}
                onClick={submitCorrectedFile}
              >
                {correctedUploading && <Spinner />}
                {correctedUploading ? 'Validating…' : 'Validate upload'}
              </Button>
            </>
          )}
          <RowsChecked meta={validationMeta} />
          {correctedUploadOk && (
            <>
              <p role="status" className="rounded-xl bg-[#DCFCE7] p-4 text-sm font-medium text-[#166534]">
                {reviewDone
                  ? 'Submitted for admin review. Track it in Seller Hub → Admin Review.'
                  : 'Validation passed with no issues. Send these products for admin review.'}
              </p>
              <Button
                type="button"
                className={cn(PRIMARY_BUTTON, 'w-full sm:w-auto sm:justify-self-start')}
                disabled={submittingReview}
                onClick={reviewDone ? () => navigate('/sellerhub') : handleSendForReview}
              >
                {submittingReview && <Spinner />}
                {reviewDone ? 'Go to Seller Hub' : submittingReview ? 'Submitting…' : 'Send for admin review'}
                {!submittingReview && <ArrowRight className="ml-2 h-4 w-4" aria-hidden />}
              </Button>
            </>
          )}
          {correctedValidationErrors.length > 0 && (
            <div className={cn(ERROR_BOX, 'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between')}>
              <p>
                {correctedValidationErrors.length} validation issue
                {correctedValidationErrors.length === 1 ? '' : 's'} found. Open the full list to review
                row and field details.
              </p>
              <Button
                type="button"
                variant="outline"
                className={cn(OUTLINE_BUTTON, 'shrink-0')}
                onClick={() => setIssuesModalOpen(true)}
              >
                View all issues
              </Button>
            </div>
          )}
        </StepCard>
      </div>

      <Dialog open={issuesModalOpen} onOpenChange={setIssuesModalOpen}>
        <DialogContent className="flex max-h-[min(90vh,800px)] w-[calc(100%-32px)] max-w-3xl flex-col gap-0 rounded-2xl border-[#E2E8F0] bg-white p-0 shadow-none">
          <DialogHeader className="shrink-0 border-b border-[#E2E8F0] p-5 pr-12 text-left">
            <DialogTitle className="flex items-center gap-2 font-[Inter] text-lg font-bold text-[#0F172A]">
              <AlertTriangle className="h-5 w-5 shrink-0 text-[#B91C1C]" aria-hidden />
              Validation issues ({correctedValidationErrors.length})
            </DialogTitle>
            <DialogDescription className="text-left text-sm text-[#334155]">
              Correct the highlighted problems in your Excel file, then save and use &quot;Validate
              upload&quot; again.
            </DialogDescription>
            <RowsChecked meta={validationMeta} />
          </DialogHeader>
          <ol className="min-h-0 flex-1 overflow-y-auto px-5">
            {correctedValidationErrors.map((item, idx) => (
              <li
                key={idx}
                className="flex gap-3 border-b border-[#E2E8F0] py-3 text-sm leading-6 text-[#0F172A] last:border-b-0"
              >
                <span className="shrink-0 font-semibold tabular-nums text-[#B91C1C]">{idx + 1}.</span>
                <span className="min-w-0 break-words">{formatValidationError(item)}</span>
              </li>
            ))}
          </ol>
          <DialogFooter className="shrink-0 border-t border-[#E2E8F0] p-4">
            <Button type="button" className={PRIMARY_BUTTON} onClick={() => setIssuesModalOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ListingChoicePage>
  );
}
