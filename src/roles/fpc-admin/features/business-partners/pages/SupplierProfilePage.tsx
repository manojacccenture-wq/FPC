import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Eye,
  MoreHorizontal,
  Package,
  Pencil,
  Wallet,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  ProfileHeader,
  ProfilePageLayout,
  StatCard,
  StatCardGrid,
  StatusBadge,
} from '../../../../../shared/components';
import {
  useGetSupplierByIdQuery,
  useGetSupplierOverviewQuery,
  useRevealPartnerBankAccountMutation,
  useRevealPartnerMobileMutation,
} from '../../../../../features/business-partners/api/businessPartnersApi';
import { PartnerProfileLayout } from '../../../../../features/business-partners/components/PartnerProfileLayout';
import { PartnerRevealModal } from '../../../../../features/business-partners/components/PartnerRevealModal';
import { SupplierOverviewTab } from '../../../../../features/business-partners/components/supplier-profile/SupplierOverviewTab';
import { SupplierQuickViewModal } from '../../../../../features/business-partners/components/supplier-profile/SupplierQuickViewModal';
import { formatSupplierCategoryLabel } from '../../../../../features/business-partners/constants/partnerOptions';
import { formatDateToDMY } from '../../../../../shared/utils/date';
import { formatIndianCurrency } from '../../../../../shared/utils/money';

interface SupplierProfilePageProps {
  readOnly?: boolean;
  basePath?: string;
}

type RevealMode = 'bank' | 'mobile' | null;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const SupplierProfilePage: React.FC<SupplierProfilePageProps> = ({
  readOnly = false,
  basePath = '/fpc/suppliers',
}) => {
  const navigate = useNavigate();
  const { supplierId } = useParams<{ supplierId: string }>();

  const {
    data: supplier,
    isLoading: isSupplierLoading,
    isError: isSupplierError,
  } = useGetSupplierByIdQuery(supplierId!, { skip: !supplierId });

  const { data: overview, isLoading: isOverviewLoading } = useGetSupplierOverviewQuery(
    supplierId!,
    { skip: !supplierId }
  );

  const [revealBankAccount] = useRevealPartnerBankAccountMutation();
  const [revealMobile] = useRevealPartnerMobileMutation();

  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [revealMode, setRevealMode] = useState<RevealMode>(null);
  const [showManageSection, setShowManageSection] = useState(false);

  const primaryBank = useMemo(() => {
    const accounts = supplier?.partner.bankAccounts ?? [];
    return accounts.find((a) => a.isPrimary) ?? accounts[0] ?? null;
  }, [supplier]);

  if (isSupplierLoading) {
    return (
      <div className="p-8 text-sm text-secondary" role="status">
        Loading supplier profile...
      </div>
    );
  }

  if (isSupplierError || !supplier) {
    return (
      <div className="space-y-4">
        <Button type="button" variant="secondary" size="sm" onClick={() => navigate(basePath)}>
          Back to all records
        </Button>
        <Alert tone="danger" title="Supplier not found">
          The requested supplier could not be found or you do not have access to it.
        </Alert>
      </div>
    );
  }

  const { partner } = supplier;
  const categoryLabel = formatSupplierCategoryLabel(supplier.supplierCategory);
  const subtitle = [partner.contactPerson, [partner.district, partner.state].filter(Boolean).join(', ')]
    .filter(Boolean)
    .join(' · ');

  const openPayable = overview?.openPayable ?? 0;
  const totalPurchases = overview?.totalPurchases ?? 0;
  const paymentTermsDays = overview?.paymentTermsDays ?? supplier.paymentTermsDays;
  const lastPurchaseDateText = overview?.lastPurchaseDate
    ? formatDateToDMY(overview.lastPurchaseDate)
    : 'No purchases yet';
  const lastPurchaseSubtext = overview?.lastPurchaseDate
    ? `${overview.lastPurchaseItemCount} input ${overview.lastPurchaseItemCount === 1 ? 'item' : 'items'}`
    : 'Create a purchase order';

  const handleGoToPurchaseOrders = () => {
    navigate('/fpc/procurement/purchase-orders');
  };

  const handleGoToInputCatalogue = () => {
    navigate('/fpc/procurement/input-catalogue');
  };

  const handleRevealSubmit = async (reason: string): Promise<string> => {
    if (revealMode === 'bank') {
      const bankId = overview?.primaryBankAccountId ?? primaryBank?.id;
      if (!bankId) throw new Error('No bank account found.');
      const res = await revealBankAccount({
        partnerId: partner.id,
        bankId,
        reason,
      }).unwrap();
      return res.accountNumber;
    }

    const res = await revealMobile({
      partnerId: partner.id,
      reason,
    }).unwrap();
    return res.mobileNumber;
  };

  return (
    <ProfilePageLayout
      header={
        <ProfileHeader
          backAction={
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<ArrowLeft className="h-4 w-4" />}
                onClick={() => navigate(basePath)}
              >
                Back to all records
              </Button>
              {showManageSection && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowManageSection(false)}
                >
                  Back to supplier overview
                </Button>
              )}
            </div>
          }
          avatarLabel={getInitials(partner.businessName)}
          title={partner.businessName}
          subtitle={subtitle}
          badges={
            <>
              <Badge variant="neutral" size="sm">
                {supplier.supplierCode}
              </Badge>
              <Badge variant="neutral" size="sm">
                {categoryLabel}
              </Badge>
              <StatusBadge
                status={supplier.status === 'Active' ? 'active' : 'inactive'}
                label={supplier.status}
              />
            </>
          }
          actions={
            <div className="flex flex-col items-end gap-1.5 relative">
              {!readOnly && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => navigate(`${basePath}/${supplier.id}/edit`)}
                >
                  Edit supplier
                </Button>
              )}
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  rightIcon={<MoreHorizontal className="h-3.5 w-3.5" />}
                  onClick={() => setIsMoreOpen((prev) => !prev)}
                >
                  More
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  leftIcon={<Eye className="h-3.5 w-3.5" />}
                  onClick={() => setIsQuickViewOpen(true)}
                >
                  Quick view
                </Button>
              </div>
              {isMoreOpen && (
                <div
                  className="absolute right-0 top-full mt-1 z-20 min-w-[180px] rounded-xl border border-default bg-white p-1.5 shadow-md"
                  role="menu"
                >
                  {!readOnly && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start"
                      onClick={() => {
                        setIsMoreOpen(false);
                        handleGoToInputCatalogue();
                      }}
                    >
                      Record purchase
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start"
                    onClick={() => {
                      setIsMoreOpen(false);
                      handleGoToPurchaseOrders();
                    }}
                  >
                    View purchase orders
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start"
                    onClick={() => {
                      setIsMoreOpen(false);
                      setShowManageSection(true);
                    }}
                  >
                    Bank &amp; documents
                  </Button>
                </div>
              )}
            </div>
          }
        />
      }
      metrics={
        !showManageSection ? (
          <StatCardGrid columns={4}>
            <StatCard
              icon={<Wallet className="h-4 w-4" />}
              label="Open payable"
              value={isOverviewLoading ? '...' : formatIndianCurrency(openPayable, { stripZeroDecimals: true })}
              hint={openPayable <= 0 ? 'No outstanding dues' : 'Pending settlement'}
            />
            <StatCard
              icon={<Clock className="h-4 w-4" />}
              label="Payment terms"
              value={`${paymentTermsDays} days`}
              hint="From invoice date"
            />
            <StatCard
              icon={<Package className="h-4 w-4" />}
              label="Total purchases"
              value={isOverviewLoading ? '...' : formatIndianCurrency(totalPurchases, { stripZeroDecimals: true })}
              hint={`${overview?.totalOrdersCount ?? 0} purchase ${(overview?.totalOrdersCount ?? 0) === 1 ? 'order' : 'orders'}`}
            />
            <StatCard
              icon={<Clock className="h-4 w-4" />}
              label="Last purchase"
              value={isOverviewLoading ? '...' : lastPurchaseDateText}
              hint={lastPurchaseSubtext}
            />
          </StatCardGrid>
        ) : undefined
      }
    >
      {showManageSection ? (
        <PartnerProfileLayout
          partner={partner}
          roleCode={supplier.supplierCode}
          roleLabel="Category"
          roleTypeOrCategoryLabel={categoryLabel}
          roleStatus={supplier.status}
          editButtonLabel="Edit supplier"
          readOnly={readOnly}
          onBack={() => setShowManageSection(false)}
          onEdit={() => navigate(`${basePath}/${supplier.id}/edit`)}
          commercialTermsCard={
            <Alert tone="info" title="Procurement & payment terms">
              Category: {categoryLabel} · Payment terms: {paymentTermsDays} days · Status: {supplier.status}
            </Alert>
          }
        />
      ) : (
        <SupplierOverviewTab
          supplier={supplier}
          overview={overview}
          readOnly={readOnly}
          onRevealBankAccount={() => setRevealMode('bank')}
          onRevealMobile={() => setRevealMode('mobile')}
          onViewTransactions={handleGoToPurchaseOrders}
          onViewPurchase={(purchaseOrderId) =>
            navigate(`/fpc/procurement/purchase-orders/${purchaseOrderId}`)
          }
          onViewBankingDetails={() => setShowManageSection(true)}
          onViewStockReceived={handleGoToPurchaseOrders}
        />
      )}

      <SupplierQuickViewModal
        isOpen={isQuickViewOpen}
        onClose={() => setIsQuickViewOpen(false)}
        supplier={supplier}
        overview={overview}
      />

      <PartnerRevealModal
        isOpen={revealMode !== null}
        title={revealMode === 'bank' ? 'Reveal bank account number' : 'Reveal mobile number'}
        fieldLabel={revealMode === 'bank' ? 'Bank account number' : 'Mobile number'}
        onClose={() => setRevealMode(null)}
        onReveal={handleRevealSubmit}
      />
    </ProfilePageLayout>
  );
};

export default SupplierProfilePage;
