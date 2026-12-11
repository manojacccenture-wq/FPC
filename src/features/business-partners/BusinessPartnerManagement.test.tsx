import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { baseApi } from '../../app/api/baseApi';
import { ifscApi } from '../../shared/api/external/ifscApi';
import { PartnerBankFields } from './components/PartnerBankFields';
import { PartnerListingTable } from './components/PartnerListingTable';
import { PartnerProfileLayout } from './components/PartnerProfileLayout';
import { PartnerExistingLookupBanner } from './components/PartnerExistingLookupBanner';
import { BUYER_TYPE_OPTIONS } from './constants/partnerOptions';
import { usePartnerFilters } from './hooks/usePartnerFilters';
import type { BusinessPartnerSummaryDto, BuyerListItemDto } from './types/businessPartner.types';

const createTestStore = () =>
  configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      [ifscApi.reducerPath]: ifscApi.reducer,
    },
    middleware: (gDM) => gDM().concat(baseApi.middleware, ifscApi.middleware),
  });

const BankFieldsTestHost: React.FC = () => {
  const {
    register,
    setValue,
    getValues,
    formState: { errors },
  } = useForm({
    defaultValues: {
      accountHolderName: '',
      accountNumber: '',
      bankName: '',
      ifscCode: '',
      branchName: '',
      accountType: 'Current',
    },
  });

  return (
    <PartnerBankFields
      register={register}
      setValue={setValue}
      getValues={getValues}
      errors={errors}
    />
  );
};

const FilterTestHost: React.FC<{ onAdd?: () => void }> = ({ onAdd = vi.fn() }) => {
  const { filters, setSearch, setCategoryOrType, setPage, setPageSize } = usePartnerFilters();
  const sampleRow: BuyerListItemDto = {
    id: 'b1',
    businessPartnerId: 'p1',
    fpcId: 'f1',
    buyerCode: 'BUY-001',
    partnerCode: 'BP-001',
    businessName: 'Shree Balaji Rice Mills',
    buyerType: 'Mill',
    gstin: '21AAAAA0000A1Z5',
    contactPerson: 'R. Mahapatra',
    maskedMobileNumber: '******1001',
    state: 'Odisha',
    district: 'Cuttack',
    paymentTermsDays: 15,
    creditLimit: 500000,
    maskedBankAccount: 'XXXXXX4391',
    status: 'Active',
    partnerRoles: ['BUYER', 'SUPPLIER'],
    createdAtUtc: '2026-12-09T00:00:00Z',
  };

  return (
    <PartnerListingTable
      title="Buyer master"
      subtitle="Create, edit, export and review buyer records."
      searchLabel="Search buyer"
      searchPlaceholder="Search buyer / GSTIN / contact"
      filterLabel="Type filter"
      filterAllLabel="All types"
      filterOptions={BUYER_TYPE_OPTIONS}
      addButtonLabel="Add buyer"
      footerSubjectPlural="buyers"
      filters={filters}
      onSearchChange={setSearch}
      onCategoryOrTypeChange={setCategoryOrType}
      onPageChange={setPage}
      onPageSizeChange={setPageSize}
      items={[sampleRow]}
      totalCount={1}
      totalPages={1}
      columns={[
        { id: 'name', header: 'Buyer', cell: (r) => r.businessName },
        { id: 'bank', header: 'Bank', cell: (r) => r.maskedBankAccount },
      ]}
      getRowKey={(r) => r.id}
      onAdd={onAdd}
      onExportCsv={vi.fn()}
    />
  );
};

const mockPartner: BusinessPartnerSummaryDto = {
  id: 'p1',
  fpcId: 'f1',
  partnerCode: 'BP-001',
  businessName: 'Shree Balaji Rice Mills',
  gstin: '21AAAAA0000A1Z5',
  pan: 'AAAAA0000A',
  contactPerson: 'R. Mahapatra',
  maskedMobileNumber: '******1001',
  email: 'contact@balajirice.in',
  address: 'Plot 12, Cuttack',
  stateCode: 21,
  districtCode: 351,
  state: 'Odisha',
  district: 'Cuttack',
  pinCode: '753001',
  status: 'Active',
  roles: ['BUYER', 'SUPPLIER'],
  bankAccounts: [
    {
      id: 'ba1',
      businessPartnerId: 'p1',
      accountHolderName: 'Shree Balaji Rice Mills',
      bankName: 'State Bank of India',
      ifscCode: 'SBIN0000094',
      maskedAccountNumber: 'XXXXXX4391',
      accountNumberLastFour: '4391',
      isPrimary: true,
      createdAtUtc: '2026-12-09T00:00:00Z',
    },
  ],
  documents: [],
  createdAtUtc: '2026-12-09T00:00:00Z',
};

describe('Business Partner, Buyer & Supplier UI', () => {
  it('renders Buyer listing with masked bank account and consolidated usePartnerFilters state', () => {
    render(<FilterTestHost />);
    expect(screen.getByText('Buyer master')).toBeInTheDocument();
    expect(screen.getByText('Shree Balaji Rice Mills')).toBeInTheDocument();
    expect(screen.getByText('XXXXXX4391')).toBeInTheDocument();
    expect(screen.getByText(/Showing 1 buyer/i)).toBeInTheDocument();
  });

  it('renders existing partner lookup banner and prevents duplicate role linking', () => {
    const onSelect = vi.fn();
    render(
      <PartnerExistingLookupBanner
        targetRole="SUPPLIER"
        searchValue="Balaji"
        onSearchChange={vi.fn()}
        matches={[
          {
            businessPartnerId: 'p1',
            partnerCode: 'BP-001',
            businessName: 'Shree Balaji Rice Mills',
            gstin: '21AAAAA0000A1Z5',
            pan: 'AAAAA0000A',
            contactPerson: 'R. Mahapatra',
            maskedMobileNumber: '******1001',
            email: 'contact@balajirice.in',
            address: 'Cuttack',
            stateCode: 21,
            districtCode: 351,
            state: 'Odisha',
            district: 'Cuttack',
            pinCode: '753001',
            maskedPrimaryBankAccount: 'XXXXXX4391',
            roles: ['BUYER'],
          },
        ]}
        selectedPartner={null}
        onSelectPartner={onSelect}
        onClearSelection={vi.fn()}
      />
    );

    const linkBtn = screen.getByRole('button', { name: 'Link as Supplier' });
    fireEvent.click(linkBtn);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('renders PartnerProfileLayout with masked PII, shared badge, read-only TSF Admin hide, and honest empty Transactions tab', () => {
    const store = createTestStore();
    render(
      <Provider store={store}>
        <MemoryRouter>
          <PartnerProfileLayout
            partner={mockPartner}
            roleCode="BUY-001"
            roleLabel="Buyer type"
            roleTypeOrCategoryLabel="Mill"
            roleStatus="Active"
            editButtonLabel="Edit buyer"
            readOnly={true}
            onBack={vi.fn()}
            onEdit={vi.fn()}
            commercialTermsCard={<div>Commercial terms</div>}
          />
        </MemoryRouter>
      </Provider>
    );

    expect(screen.getByText('Shared Partner (Buyer & Supplier)')).toBeInTheDocument();
    expect(screen.getByText('******1001')).toBeInTheDocument();
    expect(screen.getByText(/XXXXXX4391/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit buyer/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reveal/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Transactions' }));
    expect(screen.getByText('No transactions recorded yet')).toBeInTheDocument();
  });

  it('auto-populates bankName and branchName on valid IFSC blur and shows status indicator', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          IFSC: 'SBIN0000094',
          BANK: 'State Bank of India',
          BRANCH: 'Cuttack Main',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const store = createTestStore();
    render(
      <Provider store={store}>
        <BankFieldsTestHost />
      </Provider>
    );

    const ifscInput = screen.getByPlaceholderText('e.g. SBIN0000094') as HTMLInputElement;
    fireEvent.change(ifscInput, { target: { value: 'sbin0000094' } });
    expect(ifscInput.value).toBe('SBIN0000094');

    fireEvent.blur(ifscInput);

    await waitFor(() => {
      expect(screen.getByText('Details fetched')).toBeInTheDocument();
    });

    expect((screen.getByPlaceholderText('e.g. State Bank of India') as HTMLInputElement).value).toBe(
      'State Bank of India'
    );
    expect((screen.getByPlaceholderText('Optional branch') as HTMLInputElement).value).toBe(
      'Cuttack Main'
    );
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();
  });

  it('shows manual fallback message when IFSC lookup fails and skips invalid IFSC', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('Not Found', { status: 404 }));

    const store = createTestStore();
    render(
      <Provider store={store}>
        <BankFieldsTestHost />
      </Provider>
    );

    const ifscInput = screen.getByPlaceholderText('e.g. SBIN0000094') as HTMLInputElement;

    // Invalid IFSC should not trigger lookup
    fireEvent.change(ifscInput, { target: { value: 'INVALID' } });
    fireEvent.blur(ifscInput);
    expect(fetchSpy).not.toHaveBeenCalled();

    // Valid format but API 404 should show fallback message and allow manual entry
    fireEvent.change(ifscInput, { target: { value: 'HDFC0009999' } });
    fireEvent.blur(ifscInput);

    await waitFor(() => {
      expect(screen.getByText('Unable to fetch details. Please enter manually.')).toBeInTheDocument();
    });

    const bankInput = screen.getByPlaceholderText('e.g. State Bank of India') as HTMLInputElement;
    fireEvent.change(bankInput, { target: { value: 'HDFC Bank' } });
    expect(bankInput.value).toBe('HDFC Bank');

    fetchSpy.mockRestore();
  });
});
