import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { rootReducer } from '../../../app/store/rootReducer';
import { baseApi } from '../../../app/api/baseApi';
import { GlobalLoadingProvider } from '../../../shared/loading';
import { FarmerPhotoUpload } from './FarmerPhotoUpload';
import { useFarmerPhoto } from '../hooks/useFarmerPhoto';

vi.mock('../hooks/useFarmerPhoto', async (importOriginal) => {
  const original = await importOriginal<typeof import('../hooks/useFarmerPhoto')>();
  return {
    ...original,
    useFarmerPhoto: vi.fn(() => ({ photoDocument: null, photoUrl: null, isLoading: false })),
  };
});

const renderPhoto = (props: { farmerId: string | null; readOnly?: boolean }, isOnline = true) => {
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false, immutableCheck: false }).concat(
        baseApi.middleware
      ),
    preloadedState: { sync: { isOnline } as never },
  });

  return render(
    <Provider store={store}>
      <GlobalLoadingProvider>
        <FarmerPhotoUpload {...props} />
      </GlobalLoadingProvider>
    </Provider>
  );
};

describe('FarmerPhotoUpload', () => {
  beforeEach(() => {
    vi.mocked(useFarmerPhoto).mockReturnValue({
      photoDocument: null,
      photoUrl: null,
      isLoading: false,
    });
  });

  it('shows the optional photograph card with a placeholder when nothing is uploaded', () => {
    renderPhoto({ farmerId: 'farmer-1' });

    expect(screen.getByText(/farmer photograph/i)).toBeInTheDocument();
    expect(screen.getAllByText(/optional/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/upload photograph/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/upload document/i)).toBeEnabled();
    // Never required: no validation message is rendered for a missing photo.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('explains that the draft must be saved before a new farmer can upload', () => {
    renderPhoto({ farmerId: null });

    expect(screen.getByText(/generate the farmer id/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/upload document/i)).toBeDisabled();
  });

  it('blocks the upload offline without affecting the rest of the form', () => {
    renderPhoto({ farmerId: 'farmer-1' }, false);

    expect(screen.getByText(/needs an internet connection/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/upload document/i)).toBeDisabled();
  });

  it('shows the saved photograph and allows replacing it', () => {
    vi.mocked(useFarmerPhoto).mockReturnValue({
      photoDocument: {
        id: 'doc-1',
        ownerScope: 'FARMER',
        personId: '',
        documentType: 'FarmerPhoto',
        fileName: 'farmer.png',
        versionNumber: 1,
        isLatest: true,
        uploadedAtUtc: '2026-12-01T10:00:00Z',
      },
      photoUrl: 'blob:farmer-photo-1',
      isLoading: false,
    });

    renderPhoto({ farmerId: 'farmer-1' });

    expect(screen.getByAltText('Farmer photograph')).toHaveAttribute(
      'src',
      'blob:farmer-photo-1'
    );
    expect(screen.getByText('farmer.png')).toBeInTheDocument();
    expect(screen.getByLabelText(/upload document/i)).toBeEnabled();
    expect(screen.getByText('Saved')).toBeInTheDocument();
  });
});
