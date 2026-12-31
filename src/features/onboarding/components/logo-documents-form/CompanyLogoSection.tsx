import { Controller } from 'react-hook-form';
import type { Control } from 'react-hook-form';
import { Upload, AlertCircle } from 'lucide-react';
import { InfoTooltip } from '../../../../shared/components/InfoTooltip';
import { ImagePreview } from '../../../../shared/components/ImagePreview';
import { logoDocumentsGuidance } from '../../constants/fieldGuidance';
import { MAX_COMPANY_LOGO_MB, validateCompanyLogoFile } from '../../utils/documentUpload';
import type { LogoDocumentsFormValues } from '../../schemas/logoDocuments.schema';

export interface CompanyLogoSectionProps {
  control: Control<LogoDocumentsFormValues>;
  isReadOnly: boolean;
  logoFileName: string;
  displayLogoUrl: string | null;
  error?: string;
  onFileAccepted: (file: File) => void;
  onFileError: (message: string) => void;
  onClearFileError: () => void;
}

export const CompanyLogoSection = ({
  control,
  isReadOnly,
  logoFileName,
  displayLogoUrl,
  error,
  onFileAccepted,
  onFileError,
  onClearFileError,
}: CompanyLogoSectionProps) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-0.5">
        <label className="text-primary block">
          Company logo
        </label>
        <InfoTooltip
          guidance={logoDocumentsGuidance.logoFileName}
          fieldLabel="Company logo"
        />
      </div>
      <div className="flex flex-col sm:flex-row items-center gap-4">
        {/* Logo Preview Square */}
        <ImagePreview
          src={displayLogoUrl}
          alt="Company Logo"
          size="lg"
          fallbackText="No logo"
        />

        {/* Logo Upload Dropzone or Readonly Display */}
        {isReadOnly ? (
          <div className="flex-1 w-full border border-neutral-200 rounded-2xl p-5 bg-neutral-50/50">
            <div className="font-semibold text-primary text-sm truncate">
              {logoFileName || 'No logo file registered'}
            </div>
            <small className="text-secondary mt-1 block">
              PNG, JPG, WebP
            </small>
          </div>
        ) : (
          <Controller
            control={control}
            name="logoFileName"
            render={({ field }) => (
              <label className="flex-1 w-full border border-neutral-200 hover:border-brand rounded-2xl p-5 flex flex-col justify-center cursor-pointer bg-white hover:bg-neutral-50/50 transition-colors">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const validationMsg = validateCompanyLogoFile(file);
                    if (validationMsg) {
                      onFileError(validationMsg);
                      e.target.value = '';
                      return;
                    }
                    onClearFileError();
                    field.onChange(file.name);
                    onFileAccepted(file);
                  }}
                />
                <div className="flex items-center gap-2.5 font-semibold text-primary">
                  <span className="w-7 h-7 rounded-lg bg-brand-soft text-brand flex items-center justify-center shrink-0">
                    <Upload className="w-4 h-4 stroke-[2]" />
                  </span>
                  <span>
                    {field.value
                      ? field.value
                      : 'Upload Logo (PNG, JPG, WebP)'}
                  </span>
                </div>
                <small className="text-secondary mt-1 ml-9.5 block">
                  PNG, JPG, WebP • Max file size {MAX_COMPANY_LOGO_MB} MB
                </small>
                {error && (
                  <p className="text-xs text-danger mt-1.5 ml-9.5 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{error}</span>
                  </p>
                )}
              </label>
            )}
          />
        )}
      </div>
    </div>
  );
};
