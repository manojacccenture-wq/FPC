import React from 'react';
import {
  User,
  MapPin,
  Building2,
  IndianRupee,
  Edit2,
  ShieldCheck,
  AlertCircle,
  FileCheck,
} from 'lucide-react';
import { Card, Button, Badge, Alert } from '../../../../shared/components';
import type { ShareholderFormValues } from '../../types/shareholderWizard.types';

interface ShareholderReviewStepProps {
  values: ShareholderFormValues;
  onJumpToStep: (stepNumber: number) => void;
  onSubmit: () => void;
  onSaveDraft?: () => void;
  isSubmitting?: boolean;
  isSavingDraft?: boolean;
  readOnly?: boolean;
  validationErrors?: Array<{ step: number; field: string; message: string }>;
}

export const ShareholderReviewStep: React.FC<ShareholderReviewStepProps> = ({
  values,
  onJumpToStep,
  onSubmit,
  onSaveDraft,
  isSubmitting = false,
  isSavingDraft = false,
  readOnly = false,
  validationErrors = [],
}) => {
  const totalShareCapital = (values.sharesCount || 0) * (values.faceValuePerShare || 100);

  return (
    <div className="space-y-6">
      {/* Validation Errors Notice */}
      {validationErrors.length > 0 && (
        <Alert tone="danger">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>Please resolve the following before final submission:</span>
            </div>
            <ul className="list-disc list-inside text-sm space-y-1">
              {validationErrors.map((err, idx) => (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => onJumpToStep(err.step)}
                    className="underline hover:text-red-900 font-medium"
                  >
                    Step {err.step}:
                  </button>{' '}
                  {err.message}
                </li>
              ))}
            </ul>
          </div>
        </Alert>
      )}

      {/* Card 1: Personal Data & Nominees */}
      <Card className="p-6 bg-white border border-neutral-200 shadow-sm">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-neutral-100">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 text-blue-700 rounded-lg">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-primary text-base">Step 1: Personal Data & Nominees</h3>
              <p className="text-xs text-secondary">Member demographic details and designated primary nominee</p>
            </div>
          </div>
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onJumpToStep(1)}
              className="flex items-center gap-1.5"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Step 1</span>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 text-sm mb-6">
          <div>
            <span className="text-secondary text-xs block">Full Name</span>
            <span className="font-medium text-primary">{values.fullName || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Social Category</span>
            <span className="font-medium text-primary">{values.socialCategory || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Mobile Number</span>
            <span className="font-medium text-primary">{values.mobileNumber || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Aadhaar</span>
            <span className="font-medium font-mono text-primary">
              {values.maskedAadhaar || (values.aadhaarNumber ? `XXXX XXXX ${values.aadhaarNumber.slice(-4)}` : '—')}
            </span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Date of Birth</span>
            <span className="font-medium text-primary">{values.dateOfBirth || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Gender</span>
            <span className="font-medium text-primary">{values.gender || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Occupation</span>
            <span className="font-medium text-primary">{values.occupation || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Farmer Linkage</span>
            {values.isFarmerLinked ? (
              <Badge variant="success">Linked: {values.farmerMemberCode}</Badge>
            ) : (
              <span className="text-secondary">Standalone Shareholder</span>
            )}
          </div>
        </div>

        {/* Nominee Table */}
        <div className="pt-4 border-t border-neutral-100">
          <h4 className="text-xs font-semibold text-secondary uppercase tracking-wider mb-3">
            Designated Nominees ({values.nominees?.length ?? 0})
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-neutral-50 text-secondary">
                <tr>
                  <th className="p-2 font-medium">Nominee Name</th>
                  <th className="p-2 font-medium">Relationship</th>
                  <th className="p-2 font-medium">Mobile</th>
                  <th className="p-2 font-medium">DOB</th>
                  <th className="p-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {values.nominees?.map((nom, idx) => (
                  <tr key={idx} className="hover:bg-neutral-50/50">
                    <td className="p-2 font-medium text-primary">{nom.fullName || '—'}</td>
                    <td className="p-2 text-primary">{nom.relationship || '—'}</td>
                    <td className="p-2 text-primary">{nom.mobileNumber || '—'}</td>
                    <td className="p-2 text-primary">{nom.dateOfBirth || '—'}</td>
                    <td className="p-2">
                      {nom.isPrimary ? (
                        <Badge variant="success">Primary Nominee</Badge>
                      ) : (
                        <span className="text-neutral-500">Secondary</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      {/* Card 2: Address & Geography */}
      <Card className="p-6 bg-white border border-neutral-200 shadow-sm">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-neutral-100">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-50 text-amber-700 rounded-lg">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-primary text-base">Step 2: Address & Geography</h3>
              <p className="text-xs text-secondary">Operational location and postal details</p>
            </div>
          </div>
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onJumpToStep(2)}
              className="flex items-center gap-1.5"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Step 2</span>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 text-sm">
          <div>
            <span className="text-secondary text-xs block">State</span>
            <span className="font-medium text-primary">{values.state || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">District</span>
            <span className="font-medium text-primary">{values.district || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Block</span>
            <span className="font-medium text-primary">{values.blockName || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Gram Panchayat</span>
            <span className="font-medium text-primary">{values.gramPanchayat || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Village</span>
            <span className="font-medium text-primary">{values.village || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">PIN Code</span>
            <span className="font-medium font-mono text-primary">{values.pinCode || '—'}</span>
          </div>
          <div className="col-span-2">
            <span className="text-secondary text-xs block">Complete Postal Address</span>
            <span className="font-medium text-primary">{values.postalAddress || '—'}</span>
          </div>
        </div>
      </Card>

      {/* Card 3: Bank Details */}
      <Card className="p-6 bg-white border border-neutral-200 shadow-sm">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-neutral-100">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-lg">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-primary text-base">Step 3: Bank Account</h3>
              <p className="text-xs text-secondary">Member bank account for dividends and identity</p>
            </div>
          </div>
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onJumpToStep(3)}
              className="flex items-center gap-1.5"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Step 3</span>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <span className="text-secondary text-xs block">Bank Name</span>
            <span className="font-medium text-primary">{values.bankName || '—'}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Account Number</span>
            <span className="font-medium font-mono text-primary">
              {values.maskedAccountNumber || (values.accountNumber ? `**** **** ${values.accountNumber.slice(-4)}` : '—')}
            </span>
          </div>
          <div>
            <span className="text-secondary text-xs block">IFSC Code</span>
            <span className="font-medium font-mono text-primary">{values.ifscCode || '—'}</span>
          </div>
        </div>
      </Card>

      {/* Card 4: Share Capital & Payment */}
      <Card className="p-6 bg-white border border-neutral-200 shadow-sm">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-neutral-100">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-purple-50 text-purple-700 rounded-lg">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-primary text-base">Step 4: Share Capital & Payment</h3>
              <p className="text-xs text-secondary">Equity share subscription details and payment mode</p>
            </div>
          </div>
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onJumpToStep(4)}
              className="flex items-center gap-1.5"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Step 4</span>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm mb-4">
          <div>
            <span className="text-secondary text-xs block">Shares Count</span>
            <span className="font-bold text-primary text-base">{values.sharesCount}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Face Value</span>
            <span className="font-medium text-primary">₹{values.faceValuePerShare}</span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Total Share Capital</span>
            <span className="font-bold text-emerald-700 text-base">
              ₹{totalShareCapital.toLocaleString('en-IN')}
            </span>
          </div>
          <div>
            <span className="text-secondary text-xs block">Payment Mode</span>
            <Badge variant="neutral">{values.paymentMode}</Badge>
          </div>
        </div>

        <div className="pt-4 border-t border-neutral-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm">
          {values.paymentMode === 'UPI' ? (
            <div>
              <span className="text-secondary text-xs block">UPI UTR / Reference</span>
              <span className="font-mono font-medium text-primary">{values.upiTransactionRef || '—'}</span>
            </div>
          ) : (
            <div>
              <span className="text-secondary text-xs block">Cash Receipt</span>
              <span className="text-amber-800 font-medium">Physical receipt verification pending</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span className="text-xs font-medium text-emerald-800">
              {values.consentAccepted ? 'Statutory Declaration Accepted' : 'Consent Pending'}
            </span>
          </div>
        </div>
      </Card>

      {/* Action Footer */}
      {!readOnly && (
        <div className="flex items-center justify-between pt-4 border-t border-neutral-200">
          <Button
            type="button"
            variant="outline"
            onClick={() => onJumpToStep(4)}
          >
            Back to Step 4
          </Button>

          <div className="flex items-center gap-3">
            {onSaveDraft && (
              <Button
                type="button"
                variant="outline"
                disabled={isSavingDraft || isSubmitting}
                onClick={onSaveDraft}
              >
                {isSavingDraft ? 'Saving Draft...' : 'Save Draft'}
              </Button>
            )}

            <Button
              type="button"
              variant="primary"
              disabled={isSubmitting || isSavingDraft}
              onClick={onSubmit}
              className="flex items-center gap-2"
            >
              <FileCheck className="w-4 h-4" />
              <span>{isSubmitting ? 'Submitting...' : 'Submit Shareholder'}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
