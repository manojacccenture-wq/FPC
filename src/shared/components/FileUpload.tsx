import React, { forwardRef, useRef, useState, useId } from 'react';
import { Upload } from 'lucide-react';
import { cn } from '../utils/cn';
import { Button } from './Button';
import { ProgressBar } from './ProgressBar';
import { ImagePreview } from './ImagePreview';

export type FileUploadState = 'idle' | 'ready' | 'uploading' | 'failed' | 'disabled';
export type FileUploadVariant = 'default' | 'compact' | 'dashed';

export interface FileUploadProps {
  id?: string;
  className?: string;
  variant?: FileUploadVariant;
  state?: FileUploadState;
  fileName?: string;
  /** Real upload progress (0-100). Omit when the transport cannot report progress. */
  progress?: number;
  errorMessage?: string;
  accept?: string;
  maxSizeMB?: number;
  highlightMint?: boolean;
  promptText?: string;
  helperText?: string;
  /** Thumbnail for image uploads: local object URL or saved document URL. */
  previewUrl?: string | null;
  previewAlt?: string;
  onFileSelect?: (file: File) => void;
  onRetry?: () => void;
}

export const FileUpload = forwardRef<HTMLInputElement, FileUploadProps>(({
  id,
  className,
  variant = 'default',
  state = 'idle',
  fileName,
  progress,
  errorMessage = "The upload could not be completed. Check your connection and retry.",
  accept = "application/pdf,image/png,image/jpeg",
  maxSizeMB = 15,
  highlightMint = false,
  promptText,
  helperText,
  previewUrl,
  previewAlt,
  onFileSelect,
  onRetry,
}, ref) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const localInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const isDisabled = state === 'disabled';
  const isFailed = state === 'failed';
  const isUploading = state === 'uploading';
  const isReady = state === 'ready';

  const handleClick = () => {
    if (isFailed && onRetry) {
      onRetry();
      return;
    }
    if (!isDisabled && !isUploading) {
      localInputRef.current?.click();
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDisabled && !isUploading) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (!isDisabled && !isUploading && e.dataTransfer.files?.[0]) {
      onFileSelect?.(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      onFileSelect?.(e.target.files[0]);
    }
  };

  const isDashed = variant === 'dashed';

  return (
    <div
      onClick={handleClick}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "relative w-full transition-all duration-150 flex flex-col justify-center",
        isDashed
          ? "rounded-2xl border border-dashed p-4 sm:p-5 items-center text-center min-h-[96px]"
          : "rounded-card border p-4 sm:p-5 min-h-[96px]",
        // Default border & bg
        !isFailed && !highlightMint && !isDisabled && (
          isDashed
            ? "border-neutral-300 hover:border-neutral-400 bg-white hover:bg-neutral-50/50"
            : "bg-white border-default hover:border-brand"
        ),
        // Highlighted / Mint state
        highlightMint && !isFailed && !isDisabled && "bg-brand-soft border-forest-200 hover:border-brand",
        // Drag over / Focus
        isDragOver && (isDashed ? "border-brand bg-brand-soft" : "border-brand bg-brand-soft"),
        // Failed state
        isFailed && "bg-white border-danger",
        // Disabled state
        isDisabled && "bg-neutral-50 border-default opacity-70 cursor-not-allowed",
        !isDisabled && "cursor-pointer",
        className
      )}
    >
      <input
        id={inputId}
        ref={(el) => {
          localInputRef.current = el;
          if (typeof ref === 'function') ref(el);
          else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = el;
        }}
        type="file"
        accept={accept}
        disabled={isDisabled || isUploading}
        onChange={handleChange}
        className="hidden"
        aria-label="Upload document"
      />

      {/* 1. Idle State: Upload Icon, Drag prompt, spec label */}
      {state === 'idle' && (
        isDashed ? (
          <div className="flex flex-col items-center justify-center text-center select-none w-full">
            {previewUrl ? (
              <ImagePreview src={previewUrl} alt={previewAlt} size="sm" className="mb-1.5" />
            ) : (
              <Upload className="w-4 h-4 text-secondary mb-1" />
            )}
            <span className="font-semibold text-primary">
              {fileName || promptText || 'Upload file'}
            </span>
            <small className="text-secondary mt-0.5 block">
              {helperText || `PDF, PNG or JPG • Maximum ${maxSizeMB} MB`}
            </small>
          </div>
        ) : (
          <div className="flex items-center gap-3.5 select-none">
            <div className="w-9 h-9 rounded-full bg-brand-soft flex items-center justify-center shrink-0 text-brand">
              <Upload className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div className="text-left flex-1 min-w-0">
              <p className="font-semibold text-primary truncate">
                {promptText ? (
                  promptText
                ) : (
                  <>Drag file here or <span className="text-brand underline font-semibold">browse</span></>
                )}
              </p>
              <small className="text-secondary mt-0.5 block">
                {helperText || `PDF, PNG or JPG up to ${maxSizeMB}MB`}
              </small>
            </div>
          </div>
        )
      )}

      {/* 2. Ready to upload state */}
      {isReady && (
        <div className="flex items-center justify-between gap-3 text-left w-full">
          <div className="flex items-center gap-3 min-w-0">
            {previewUrl ? (
              <ImagePreview src={previewUrl} alt={previewAlt} size="xs" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-brand-soft flex items-center justify-center text-brand shrink-0">
                <Upload className="w-4 h-4 stroke-[2]" />
              </div>
            )}
            <div className="min-w-0">
              <p className="font-semibold text-primary truncate">
                {fileName || "Document_Verified.pdf"}
              </p>
              <small className="text-secondary mt-0.5 block">
                Ready to upload
              </small>
            </div>
          </div>
        </div>
      )}

      {/* 3. Uploading state with progress bar */}
      {isUploading && (
        <div className="space-y-2 select-none text-left w-full" role="status" aria-live="polite">
          <div className="flex items-center justify-between gap-3 font-semibold text-primary">
            <span className="truncate">{fileName || "Document"}</span>
            {typeof progress === 'number' && Number.isFinite(progress) && (
              <span className="text-brand tabular-nums">
                {Math.min(100, Math.max(0, Math.round(progress)))}%
              </span>
            )}
          </div>
          {typeof progress === 'number' && Number.isFinite(progress) ? (
            <ProgressBar percent={progress} size="xs" />
          ) : (
            <>
              <div
                className="h-1 w-full overflow-hidden rounded-full bg-neutral-100"
                aria-hidden="true"
              >
                <div className="h-full w-1/3 rounded-full bg-[#0F4C36] animate-pulse" />
              </div>
              <small className="block text-secondary">Uploading…</small>
            </>
          )}
        </div>
      )}

      {/* 4. Failed state with error and retry action */}
      {isFailed && (
        <div className="flex items-center justify-between gap-3 text-left w-full">
          <div className="min-w-0">
            <p className="font-semibold text-danger">
              Upload failed
            </p>
            <small className="text-secondary mt-0.5 block">
              {errorMessage}
            </small>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={(e) => {
              e.stopPropagation();
              onRetry?.();
            }}
            className="font-semibold text-brand hover:underline shrink-0 p-0 h-auto"
          >
            Retry
          </Button>
        </div>
      )}

      {/* 5. Disabled state */}
      {isDisabled && (
        <div className="flex items-center gap-3.5 select-none opacity-60 w-full">
          <div className="w-9 h-9 rounded-full bg-neutral-200 flex items-center justify-center shrink-0 text-neutral-400">
            <Upload className="w-4 h-4" />
          </div>
          <div className="text-left">
            <p className="font-semibold text-neutral-400">
              Upload disabled
            </p>
            <small className="text-neutral-400 mt-0.5 block">
              Action currently unavailable
            </small>
          </div>
        </div>
      )}
    </div>
  );
});

FileUpload.displayName = "FileUpload";
