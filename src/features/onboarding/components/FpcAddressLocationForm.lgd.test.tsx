import { describe, it, expect, vi, beforeAll, beforeEach, afterEach, afterAll } from 'vitest';

vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost/api/v1');
});

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { baseApi } from '../../../app/api/baseApi';
import { FpcAddressLocationForm } from './FpcAddressLocationForm';
import { addressLocationSchema, type AddressLocationFormValues } from '../schemas/addressLocation.schema';
import type { StepFormHandle } from '../types';
import type { AddressLocationFileMap } from '../utils/documentUpload';

const server = setupServer();

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('FpcAddressLocationForm LGD cascading integration', () => {
  beforeAll(() => {
    server.listen({ onUnhandledFrame: 'bypass' });
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = vi.fn();
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
    server.use(
      http.get('http://localhost/api/v1/locations/states', () =>
        HttpResponse.json({
          success: true,
          data: [
            { code: 21, name: 'Odisha' },
            { code: 20, name: 'Jharkhand' },
          ],
        })
      ),
      http.get('http://localhost/api/v1/locations/states/21/districts', () =>
        HttpResponse.json({
          success: true,
          data: [
            { code: 344, name: 'Jajpur' },
            { code: 345, name: 'Keonjhar' },
          ],
        })
      ),
      http.get('http://localhost/api/v1/locations/states/20/districts', () =>
        HttpResponse.json({
          success: true,
          data: [{ code: 320, name: 'West Singhbhum' }],
        })
      ),
      http.get('http://localhost/api/v1/locations/districts/344/villages', () =>
        HttpResponse.json({
          success: true,
          data: {
            items: [
              { code: 405275, name: 'Bhurukundi' },
              { code: 405276, name: 'Duburi' },
            ],
            totalCount: 2,
            pageNumber: 1,
            pageSize: 50,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false,
          },
        })
      ),
      http.get('http://localhost/api/v1/locations/districts/320/villages', () =>
        HttpResponse.json({
          success: true,
          data: {
            items: [{ code: 501001, name: 'Chaibasa Village' }],
            totalCount: 1,
            pageNumber: 1,
            pageSize: 50,
            totalPages: 1,
            hasPreviousPage: false,
            hasNextPage: false,
          },
        })
      )
    );
  });

  afterEach(() => {
    server.resetHandlers();
  });

  afterAll(() => {
    server.close();
  });

  it('removes hardcoded Odisha/Jajpur/Jajpur Sadar defaults and cascades State -> District -> Village with dependent resets', async () => {
    const formRef = React.createRef<StepFormHandle<AddressLocationFormValues, AddressLocationFileMap>>();
    const store = createTestStore();

    render(
      <Provider store={store}>
        <FpcAddressLocationForm
          ref={formRef}
          onSubmit={vi.fn()}
          onPreviousStep={vi.fn()}
        />
      </Provider>
    );

    // Defaults must NOT be hardcoded Odisha / Jajpur / Jajpur Sadar
    expect(formRef.current?.getDraftValues().state).toBe('');
    expect(formRef.current?.getDraftValues().district).toBe('');
    expect(formRef.current?.getDraftValues().block).toBe('');
    expect(formRef.current?.getDraftValues().stateCode).toBeNull();

    // Select State = Odisha (21)
    const stateBtn = document.getElementById('fpc-state')!;
    fireEvent.click(stateBtn);
    fireEvent.click(await screen.findByRole('option', { name: 'Odisha' }));

    expect(formRef.current?.getDraftValues().stateCode).toBe(21);
    expect(formRef.current?.getDraftValues().state).toBe('Odisha');

    // Select District = Jajpur (344)
    const districtBtn = document.getElementById('fpc-district')!;
    await waitFor(() => expect(districtBtn).not.toBeDisabled());
    fireEvent.click(districtBtn);
    fireEvent.click(await screen.findByRole('option', { name: 'Jajpur' }));

    expect(formRef.current?.getDraftValues().districtCode).toBe(344);
    expect(formRef.current?.getDraftValues().district).toBe('Jajpur');

    // Select Village = Bhurukundi (405275)
    const villageBtn = document.getElementById('fpc-village')!;
    await waitFor(() => expect(villageBtn).not.toBeDisabled());
    fireEvent.click(villageBtn);
    fireEvent.click(await screen.findByRole('option', { name: 'Bhurukundi' }));

    expect(formRef.current?.getDraftValues().villageCode).toBe(405275);
    expect(formRef.current?.getDraftValues().village).toBe('Bhurukundi');

    // Changing State to Jharkhand must reset District and Village
    fireEvent.click(document.getElementById('fpc-state')!);
    fireEvent.click(await screen.findByRole('option', { name: 'Jharkhand' }));

    expect(formRef.current?.getDraftValues().stateCode).toBe(20);
    expect(formRef.current?.getDraftValues().state).toBe('Jharkhand');
    expect(formRef.current?.getDraftValues().districtCode).toBeNull();
    expect(formRef.current?.getDraftValues().district).toBe('');
    expect(formRef.current?.getDraftValues().villageCode).toBeNull();
    expect(formRef.current?.getDraftValues().village).toBe('');
  });

  it('preserves legacy Draft names without LGD codes for editing while requiring LGD selection on submit', async () => {
    const formRef = React.createRef<StepFormHandle<AddressLocationFormValues, AddressLocationFileMap>>();
    const onSubmit = vi.fn();
    const store = createTestStore();

    render(
      <Provider store={store}>
        <FpcAddressLocationForm
          ref={formRef}
          initialData={{
            streetAddress: 'Plot 1',
            state: 'Odisha',
            district: 'Jajpur',
            block: 'Danagadi',
            gramPanchayat: 'Kalinganagar',
            village: 'Duburi',
            pinCode: '755026',
            officeMobile: '9876543210',
            officialEmail: 'test@fpc.in',
            latitude: '20.9',
            longitude: '86.3',
            coordinateSource: 'manual',
            coordinatesConfirmed: true,
          }}
          onSubmit={onSubmit}
          onPreviousStep={vi.fn()}
        />
      </Provider>
    );

    // Draft values preserve legacy text names even without LGD codes
    const draftValues = formRef.current!.getDraftValues();
    expect(draftValues.state).toBe('Odisha');
    expect(draftValues.district).toBe('Jajpur');
    expect(draftValues.stateCode).toBeNull();

    // Final submission schema validation blocks submission until LGD State/District/Village are selected
    const parsed = addressLocationSchema.safeParse(draftValues);
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const messages = parsed.error.issues.map((i) => i.message);
      expect(messages).toContain('Please select a State from the LGD master list');
      expect(messages).toContain('Please select a District from the LGD master list');
      expect(messages).toContain('Please select a Village from the LGD master list');
    }
  });
});
