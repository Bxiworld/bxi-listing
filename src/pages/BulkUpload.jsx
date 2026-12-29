import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { ListingChoicePage } from '../components/ListingChoice';
import { FormCard, OUTLINE_BUTTON, PRIMARY_BUTTON } from '../components/ListingFormParts';
import { RemoveButton } from '../components/MediaFormFields';
import { getStepCategoryName, getStepCategoryPhoto } from '../components/ProductStepLayout';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';
import { bulkUploadApi } from '../utils/api';
import { downloadBulkUploadTemplate, downloadRemoteBulkTemplate } from '../utils/excelTemplates';

const MAX_BYTES = 10 * 1024 * 1024;

const getFileProblem = (file) => {
  // By name: a PC without Excel reports no file type for .xlsx.
  if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
    return 'Please upload an Excel (.xlsx, .xls) or CSV file';
  }
  return file.size > MAX_BYTES ? 'File size should be less than 10MB' : '';
};

const formatSize = (bytes) =>
  bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const downloadTemplate = async (category) => {
  const remote = await downloadRemoteBulkTemplate(category);
  if (remote === 'opened') toast.info('Opening template in a new tab');
  else if (remote === 'saved' || downloadBulkUploadTemplate(category)) {
    toast.success('Template downloaded');
  } else toast.info('Template download will be available soon');
};

const StepNumber = ({ step }) => <span className="block text-[13px] font-semibold text-[#A03375]">Step {step}</span>;

const FileDrop = ({ onFile }) => {
  const [isOver, setIsOver] = useState(false);
  return (
    <label
      htmlFor="bulk-file"
      data-testid="dropzone"
      onDragOver={(e) => {
        e.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsOver(false);
        if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-[#C64091] px-4 py-10 text-center focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#C64091] hover:bg-[#FEF7FC]',
        isOver ? 'bg-[#FCE7F3]' : 'bg-white',
      )}
    >
      <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#FCE7F3] text-[#C64091]">
        <Upload className="h-6 w-6" aria-hidden />
      </span>
      <span className="text-sm text-[#0F172A]">
        <span className="font-semibold text-[#A03375]">Click to upload</span> or drag and drop
      </span>
      <span className="text-[13px] text-[#334155]">Excel (.xlsx, .xls) or CSV files only, up to 10MB</span>
      <input
        id="bulk-file"
        type="file"
        accept=".xlsx,.xls,.csv"
        data-testid="file-input"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files[0];
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
    </label>
  );
};

export default function BulkUpload({ category: routeCategory = 'textile' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const category = location.state?.bulkUploadCategory || routeCategory;
  const categoryName = getStepCategoryName(category);
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  const pickFile = (next) => {
    const problem = getFileProblem(next);
    if (problem) toast.error(problem);
    else setFile(next);
  };

  const upload = async () => {
    setIsUploading(true);
    try {
      const formData = new window.FormData();
      formData.append('file', file);
      // The server expects category|subcategory|data (e.g. lifestyle → Product_Lifestyle)
      formData.append('category', category);
      const { data } = await bulkUploadApi.uploadBulkFile(formData);
      if (!data?.success || !data?.processing) {
        toast.success('File uploaded successfully!');
        void navigate('/sellerhub');
        return;
      }
      toast.success(
        data.bulkUpload_response?.message || 'File submitted. AI is processing your spreadsheet.',
      );
      const webhookId = data.webhook_response?._id;
      // The id is in the address, so the job can be opened again after a refresh.
      void navigate(webhookId ? `/bulkupload/status/${webhookId}` : '/bulkupload/status', {
        replace: true,
        state: {
          jobId: data.bulkUpload_response?.job_id,
          webhookId,
          storeResponse: data.storeResponse,
          fileName: file.name,
          category,
          initialMessage: data.bulkUpload_response?.message,
        },
      });
    } catch (error) {
      toast.error(error?.response?.data?.message || error?.message || 'Upload failed. Please try again.');
      setIsUploading(false);
    }
  };

  return (
    <ListingChoicePage
      testId="bulk-upload-page"
      crumb="Bulk Upload"
      title={`Bulk Upload - ${categoryName}`}
      subtitle="Upload multiple products at once using an Excel or CSV file."
    >
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4">
        <div className="relative h-[120px] overflow-hidden rounded-2xl border border-[#E2E8F0] sm:h-[150px]">
          <img src={getStepCategoryPhoto(category)} alt="" className="h-full w-full object-cover" />
        </div>
        <FormCard
          icon={Download}
          title={
            <>
              <StepNumber step={1} />
              Get the template
            </>
          }
          desc={`Use the official layout for ${categoryName} so columns match what our system expects. Fill in one row per product.`}
        >
          <Button
            type="button"
            variant="outline"
            onClick={() => void downloadTemplate(category)}
            className={cn(OUTLINE_BUTTON, 'justify-self-start')}
            data-testid="btn-download-template"
          >
            <Download className="mr-2 h-4 w-4" aria-hidden />
            Download template
          </Button>
        </FormCard>
        <FormCard
          icon={Upload}
          title={
            <>
              <StepNumber step={2} />
              Upload your completed file
            </>
          }
          desc="AI then cleans your data, and you check the result before it goes for approval."
        >
          {file ? (
            <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] p-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#DCFCE7] text-[#15803D]">
                <FileSpreadsheet className="h-6 w-6" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-all text-sm font-semibold text-[#0F172A]">{file.name}</p>
                <p className="text-[13px] text-[#334155]">{formatSize(file.size)}</p>
              </div>
              {!isUploading && <RemoveButton label="Remove file" onClick={() => setFile(null)} />}
            </div>
          ) : (
            <FileDrop onFile={pickFile} />
          )}
          <Button
            type="button"
            onClick={() => void upload()}
            disabled={!file || isUploading}
            className={cn(PRIMARY_BUTTON, 'w-full sm:w-auto sm:justify-self-end')}
            data-testid="btn-upload"
          >
            {isUploading ? 'Uploading...' : 'Upload and continue'}
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
          </Button>
        </FormCard>
      </div>
    </ListingChoicePage>
  );
}
