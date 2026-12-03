import React, { useState } from 'react';
import { resolveErrorMessage } from '../../../../../shared/forms/apiErrors';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Coins,
  CheckCircle2,
  Eye,
  Edit,
  Trash2,
  ShieldAlert,
  Settings2,
  Receipt,
} from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Select,
  Badge,
  Pagination,
  ConfirmationModal,
  Alert,
  Modal,
} from '../../../../../shared/components';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { GlobalLoadingOverlay, usePageLoading } from '../../../../../shared/loading';
import { useAppSelector } from '../../../../../app/store/hooks';
import {
  useGetFpcSharePolicyQuery,
  useUpdateFpcSharePolicyMutation,
} from '../../../../../features/fpc/api/fpcApi';
import {
  useGetShareholdersPagedQuery,
  useVerifySubscriptionPaymentMutation,
  useDeleteApprovedShareholderMutation,
  useDeleteDraftShareholderMutation,
  type ShareholderSummaryDto,
} from '../../../../../features/shareholders/api/shareholdersApi';

export const ShareholdersPage: React.FC = () => {
  const navigate = useNavigate();
  const { withPageLoading } = usePageLoading();
  const { activeFpcId, activeRole } = useAppSelector((state) => state.auth);
  const isTsfAdmin = activeRole === 'TsfAdmin';
  const isFpcAdmin = activeRole === 'FpcAdmin';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('All');
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [policyFaceValue, setPolicyFaceValue] = useState('');
  const [policyMaxShares, setPolicyMaxShares] = useState('');
  const [verifyTarget, setVerifyTarget] = useState<ShareholderSummaryDto | null>(null);
  const [optionATarget, setOptionATarget] = useState<ShareholderSummaryDto | null>(null);
  const [optionBTarget, setOptionBTarget] = useState<ShareholderSummaryDto | null>(null);
  const [banner, setBanner] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const { pageNumber, pageSize, setPage, changePageSize, resetPagination, restorePageAfterRemoval, paginationParams } =
    usePaginationState({ initialPage: 1, initialPageSize: 10 });

  const { data: sharePolicy } = useGetFpcSharePolicyQuery(activeFpcId ?? '', {
    skip: !activeFpcId,
  });

  const { data: pagedShareholders, isLoading, isFetching } = useGetShareholdersPagedQuery({
    ...paginationParams,
    fpcId: activeFpcId || undefined,
    search: search.trim() || undefined,
    status: statusFilter === 'All' ? undefined : statusFilter,
    paymentVerificationStatus: paymentStatusFilter === 'All' ? undefined : paymentStatusFilter,
  });

  const [updateSharePolicy, { isLoading: isUpdatingPolicy }] = useUpdateFpcSharePolicyMutation();
  const [verifyPayment, { isLoading: isVerifying }] = useVerifySubscriptionPaymentMutation();
  const [deleteApproved, { isLoading: isDeletingA }] = useDeleteApprovedShareholderMutation();
  const [deleteDraft, { isLoading: isDeletingB }] = useDeleteDraftShareholderMutation();

  const handleOpenPolicyModal = () => {
    setPolicyFaceValue(String(sharePolicy?.faceValuePerShare ?? 100));
    setPolicyMaxShares(String(sharePolicy?.maxSharesPerShareholder ?? 100));
    setShowPolicyModal(true);
  };

  const handleSavePolicy = async () => {
    if (!activeFpcId) return;
    setBanner(null);
    try {
      await withPageLoading(
        () =>
          updateSharePolicy({
            fpcId: activeFpcId,
            faceValuePerShare: Number(policyFaceValue),
            maxSharesPerShareholder: Number(policyMaxShares),
          }).unwrap(),
        { message: 'Updating share policy…' }
      );
      setShowPolicyModal(false);
      setBanner({ tone: 'success', text: 'FPC share policy updated successfully.' });
    } catch (err: unknown) {
      setBanner({
        tone: 'danger',
        text: resolveErrorMessage(err, 'Unable to update share policy.'),
      });
    }
  };

  const handleConfirmVerifyPayment = async (remarks?: string) => {
    if (!verifyTarget?.latestSubscriptionId || isTsfAdmin) return;
    const shareholderId = verifyTarget.id;
    const subscriptionId = verifyTarget.latestSubscriptionId;
    setBanner(null);
    const isCash = verifyTarget.latestPaymentMode === 'CASH';
    try {
      await withPageLoading(
        () =>
          verifyPayment({
            shareholderId,
            subscriptionId,
            approve: true,
            confirmPhysicalCashReceived: isCash,
            remarks,
          }).unwrap(),
        { message: 'Verifying payment & approving shareholder…' }
      );
      setVerifyTarget(null);
      setBanner({
        tone: 'success',
        text: 'Payment manually verified and Direct Shareholder Approval executed.',
      });
    } catch (err: unknown) {
      setBanner({
        tone: 'danger',
        text: resolveErrorMessage(err, 'Payment verification failed.'),
      });
    }
  };

  return (
    <div className="section-flow text-left space-y-6">
      <GlobalLoadingOverlay isOpen={isLoading} message="Loading shareholders…" />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="page-eyebrow mb-1">
            EQUITY SHAREHOLDERS {isTsfAdmin ? '· READ-ONLY OVERSIGHT' : ''}
          </div>
          <h1 className="page-title flex items-center gap-2">
            <Coins className="w-6 h-6 text-[#0F4C36]" />
            Shareholders & Capital Payments
          </h1>
          <p className="page-subtitle mt-1">
            {isTsfAdmin
              ? 'Read-only oversight of shareholder capital subscriptions and payment verification status (masked PII).'
              : 'Manage 5-step shareholder allotments, UPI/Cash manual verification, and Direct Shareholder Approval.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sharePolicy && (
            <div className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs text-secondary">
              Face Value: <strong className="text-primary">₹{sharePolicy.faceValuePerShare}</strong> · Max:{' '}
              <strong className="text-primary">{sharePolicy.maxSharesPerShareholder}</strong> shares
            </div>
          )}
          {isFpcAdmin && (
            <>
              <Button
                variant="outline"
                size="sm"
                leadingIcon={<Settings2 className="w-4 h-4" />}
                onClick={handleOpenPolicyModal}
              >
                Share Policy
              </Button>
              <Button
                variant="primary"
                size="md"
                leadingIcon={<Plus className="w-4 h-4" />}
                onClick={() => navigate('/fpc/shareholders/new')}
              >
                Register Shareholder
              </Button>
            </>
          )}
        </div>
      </div>

      {isTsfAdmin && (
        <Alert tone="info" variant="soft" size="sm">
          TSF Central Admin Mode: Shareholder records are strictly read-only. Mutations, payment verification, and PII reveal are restricted to FPC Administrators.
        </Alert>
      )}

      {banner && (
        <Alert tone={banner.tone} variant="soft" size="sm">
          {banner.text}
        </Alert>
      )}

      <Card className="p-5 space-y-4 border border-neutral-200/80">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input
            size="sm"
            leadingIcon={<Search className="w-4 h-4" />}
            placeholder="Search shareholder name, code, village..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              resetPagination();
            }}
          />
          <Select
            size="sm"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              resetPagination();
            }}
            options={[
              { value: 'All', label: 'All Allotment Statuses' },
              { value: 'Draft', label: 'Draft' },
              { value: 'Submitted', label: 'Submitted (Awaiting Verify)' },
              { value: 'Approved', label: 'Approved & Active' },
            ]}
          />
          <Select
            size="sm"
            value={paymentStatusFilter}
            onChange={(e) => {
              setPaymentStatusFilter(e.target.value);
              resetPagination();
            }}
            options={[
              { value: 'All', label: 'All Payment Statuses' },
              { value: 'PendingVerification', label: 'Pending Verification' },
              { value: 'Verified', label: 'Verified' },
              { value: 'Rejected', label: 'Rejected' },
            ]}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs uppercase text-secondary">
                <th className="py-3 px-3">Code</th>
                <th className="py-3 px-3">Shareholder</th>
                <th className="py-3 px-3">Masked Aadhaar</th>
                <th className="py-3 px-3 text-right">Shares</th>
                <th className="py-3 px-3 text-right">Capital (INR)</th>
                <th className="py-3 px-3">Payment</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-secondary">
                    Loading shareholders...
                  </td>
                </tr>
              ) : (pagedShareholders?.items.length ?? 0) === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-secondary">
                    No shareholder records found.
                  </td>
                </tr>
              ) : (
                pagedShareholders!.items.map((sh) => {
                  const isPendingVerify =
                    sh.latestPaymentVerificationStatus === 'PendingVerification' &&
                    sh.status === 'Submitted' &&
                    Boolean(sh.latestSubscriptionId);
                  return (
                    <tr key={sh.id} className="hover:bg-neutral-50/70">
                      <td className="py-3 px-3 font-mono text-xs font-semibold">{sh.shareholderCode ?? '—'}</td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-primary">{sh.fullName}</p>
                        <p className="text-xs text-secondary">{sh.village ?? ''}</p>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs">{sh.maskedAadhaar}</td>
                      <td className="py-3 px-3 text-right">{sh.totalShares}</td>
                      <td className="py-3 px-3 text-right">₹{sh.totalShareCapital.toFixed(2)}</td>
                      <td className="py-3 px-3">
                        <Badge
                          variant={
                            sh.latestPaymentVerificationStatus === 'Verified'
                              ? 'success'
                              : sh.latestPaymentVerificationStatus === 'Rejected'
                                ? 'danger'
                                : 'warning'
                          }
                          size="sm"
                        >
                          {sh.latestPaymentMode} · {sh.latestPaymentVerificationStatus}
                        </Badge>
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant={sh.isActive ? 'success' : sh.status === 'Draft' ? 'neutral' : 'info'} size="sm">
                          {sh.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="xs"
                            leadingIcon={isTsfAdmin ? <Eye className="w-3 h-3" /> : <Edit className="w-3 h-3" />}
                            onClick={() => navigate(`/fpc/shareholders/${sh.id}`)}
                          >
                            {isTsfAdmin ? 'Inspect' : sh.status === 'Draft' ? 'Resume' : 'View'}
                          </Button>
                          {sh.status !== 'Draft' && (
                            <Button
                              variant="outline"
                              size="xs"
                              leadingIcon={<Receipt className="w-3 h-3" />}
                              onClick={() => navigate(`/fpc/shareholders/${sh.id}/receipt`)}
                            >
                              Receipt
                            </Button>
                          )}
                          {isFpcAdmin && isPendingVerify && (
                            <Button
                              variant="primary"
                              size="xs"
                              leadingIcon={<CheckCircle2 className="w-3 h-3" />}
                              onClick={() => setVerifyTarget(sh)}
                            >
                              Verify {sh.latestPaymentMode}
                            </Button>
                          )}
                          {isFpcAdmin &&
                            (sh.status === 'Draft' ? (
                              <Button
                                variant="ghost"
                                size="xs"
                                className="text-danger hover:text-danger"
                                onClick={() => setOptionBTarget(sh)}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            ) : (
                              <Button
                                variant="ghost"
                                size="xs"
                                className="text-danger hover:text-danger"
                                onClick={() => setOptionATarget(sh)}
                              >
                                <ShieldAlert className="w-3.5 h-3.5" />
                              </Button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {(pagedShareholders?.totalCount ?? 0) > 0 && (
          <Pagination
            pageNumber={pageNumber}
            pageSize={pageSize}
            totalCount={pagedShareholders!.totalCount}
            totalPages={pagedShareholders!.totalPages}
            onPageChange={setPage}
            onPageSizeChange={changePageSize}
            isLoading={isFetching}
          />
        )}
      </Card>

      {/* FPC Share Policy Configuration Modal */}
      <Modal
        isOpen={showPolicyModal}
        onClose={() => setShowPolicyModal(false)}
        title="Configure FPC Share Policy"
        description="Updates Face Value per Share and Max Shares per Shareholder. Existing allotted subscriptions preserve historical snapshots."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowPolicyModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" isLoading={isUpdatingPolicy} onClick={handleSavePolicy}>
              Save Share Policy
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label="Face Value Per Share (INR)"
            type="number"
            step="0.01"
            min="1"
            value={policyFaceValue}
            onChange={(e) => setPolicyFaceValue(e.target.value)}
          />
          <Input
            label="Max Shares Per Shareholder"
            type="number"
            min="1"
            value={policyMaxShares}
            onChange={(e) => setPolicyMaxShares(e.target.value)}
          />
        </div>
      </Modal>

      {/* Payment Verification Confirmation Modal (mandatory physical cash acknowledgement when CASH) */}
      <ConfirmationModal
        isOpen={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        onConfirm={handleConfirmVerifyPayment}
        title={
          verifyTarget?.latestPaymentMode === 'CASH'
            ? 'Confirm Physical Cash Receipt & Direct Approval'
            : 'Manually Verify UPI Receipt & Direct Approval'
        }
        description={`Verify payment for ${verifyTarget?.fullName ?? 'shareholder'} and execute Direct Shareholder Approval immediately.`}
        confirmLabel="Verify & Approve Shareholder"
        isLoading={isVerifying}
        confirmCheckboxLabel={
          verifyTarget?.latestPaymentMode === 'CASH'
            ? 'I explicitly confirm that the physical cash payment has been received in the FPC chest/counter.'
            : 'I confirm that the UPI UTR receipt has been independently verified against the FPC bank account/UPI app.'
        }
        remarksLabel="Verification Remarks"
        remarksRequired
        remarksMinLength={5}
      />

      {/* Option A Delete */}
      <ConfirmationModal
        isOpen={Boolean(optionATarget)}
        onClose={() => setOptionATarget(null)}
        onConfirm={async (reason) => {
          if (!optionATarget || !reason) return;
          await withPageLoading(
            async () => {
              const totalCountBeforeRemoval = pagedShareholders?.totalCount ?? 0;
              await deleteApproved({ id: optionATarget.id, reason }).unwrap();
              restorePageAfterRemoval(1, totalCountBeforeRemoval);
              setOptionATarget(null);
            },
            { message: 'Removing approved shareholder…' }
          );
        }}
        title="Option A — Soft-Delete Shareholder"
        description={`Confirm soft-deletion of ${optionATarget?.fullName ?? 'shareholder'}. Preserves audit logs.`}
        confirmLabel="Confirm Delete"
        variant="destructive"
        isLoading={isDeletingA}
        remarksLabel="Mandatory Deletion Reason"
        remarksRequired
        remarksMinLength={5}
      />

      {/* Option B Draft Delete */}
      <ConfirmationModal
        isOpen={Boolean(optionBTarget)}
        onClose={() => setOptionBTarget(null)}
        onConfirm={async () => {
          if (!optionBTarget) return;
          await withPageLoading(
            async () => {
              const totalCountBeforeRemoval = pagedShareholders?.totalCount ?? 0;
              await deleteDraft(optionBTarget.id).unwrap();
              restorePageAfterRemoval(1, totalCountBeforeRemoval);
              setOptionBTarget(null);
            },
            { message: 'Deleting draft shareholder…' }
          );
        }}
        title="Option B — Delete Shareholder Draft"
        description="Delete this Draft shareholder application?"
        confirmLabel="Delete Draft"
        variant="destructive"
        isLoading={isDeletingB}
      />
    </div>
  );
};

export default ShareholdersPage;
