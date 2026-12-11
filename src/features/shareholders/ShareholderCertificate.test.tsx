import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ShareholderCertificateDocument } from './components/certificate/ShareholderCertificateDocument';
import type { ShareholderCertificateDto } from './api/shareholdersApi';

const SAMPLE_CERT: ShareholderCertificateDto = {
  shareholderId: 'sh-1',
  fpcId: 'fpc-1',
  shareholderCode: '01',
  fullName: 'Nikhil Pramanik',
  memberCount: 1,
  village: 'Janum',
  gramPanchayat: 'Janum',
  blockName: 'Kukru',
  district: 'Seraikela',
  state: 'Jharkhand',
  totalShares: 100,
  totalShareCapital: 1000,
  faceValuePerShare: 10,
  issuedDateUtc: '2025-03-21T06:00:00Z',
  fpcName: 'Ual Baha Farmer Producer Company Limited',
  fpcCin: 'U46209JH2024PTC022984',
  fpcPan: 'AADCU6240L',
  fpcTan: 'RCHU01073C',
  fpcRegistrationDate: '2024-07-17',
  companyLogoDocumentId: null,
};

describe('ShareholderCertificateDocument', () => {
  it('renders exact reference labels, English FPC name, corrected incorporation text, and dynamic shareholder values', () => {
    render(<ShareholderCertificateDocument certificate={SAMPLE_CERT} />);

    expect(screen.getByText('CIN:U46209JH2024PTC022984')).toBeInTheDocument();
    expect(screen.getByText('Date of Incorporation-17/07/2024')).toBeInTheDocument();
    expect(screen.getByText('PAN-AADCU6240L')).toBeInTheDocument();
    expect(screen.getByText('TAN-RCHU01073C')).toBeInTheDocument();
    expect(screen.getByText('Ual Baha Farmer Producer Company Limited')).toBeInTheDocument();
    expect(screen.getByText('अंश पूंजी प्रमाण पत्र')).toBeInTheDocument();
    expect(screen.getByText('SHARE CERTIFICATE')).toBeInTheDocument();
    expect(screen.getByText('अंश पूंजी दर प्रति अंश रू. 10.00 (दस रूपये)')).toBeInTheDocument();

    expect(screen.getByTestId('cert-shareholder-name')).toHaveTextContent('Nikhil Pramanik');
    expect(screen.getByTestId('cert-member-count')).toHaveTextContent('01');
    expect(screen.getByTestId('cert-village')).toHaveTextContent('Janum');
    expect(screen.getByTestId('cert-panchayat')).toHaveTextContent('Janum');
    expect(screen.getByTestId('cert-block')).toHaveTextContent('Kukru');
    expect(screen.getByTestId('cert-district')).toHaveTextContent('Seraikela');
    expect(screen.getByTestId('cert-capital')).toHaveTextContent('1000/-');
    expect(screen.getByTestId('cert-shares')).toHaveTextContent('100');
    expect(screen.getByTestId('cert-register-no')).toHaveTextContent('01');
    expect(screen.getByTestId('cert-issue-day')).toHaveTextContent('21');
    expect(screen.getByTestId('cert-issue-month')).toHaveTextContent('March');
    expect(screen.getByTestId('cert-issue-year')).toHaveTextContent('2025');
  });

  it('keeps Registered Folio Number, Share Certificate Number, and signature areas completely blank', () => {
    render(<ShareholderCertificateDocument certificate={SAMPLE_CERT} />);

    expect(screen.getByTestId('cert-folio-blank')).toHaveTextContent('');
    expect(screen.getByTestId('cert-number-blank')).toHaveTextContent('');
    expect(screen.getByText('CEO')).toBeInTheDocument();
    expect(screen.getByText('CHAIRPERSON')).toBeInTheDocument();
    expect(screen.getByText('DIRECTOR')).toBeInTheDocument();
  });

  it('handles long shareholder names and missing optional FPC fields gracefully', () => {
    render(
      <ShareholderCertificateDocument
        certificate={{
          ...SAMPLE_CERT,
          fullName: 'Subhashree Priyadarshini Mohanty-Choudhury',
          fpcCin: null,
          fpcPan: null,
          fpcTan: null,
          fpcRegistrationDate: null,
          district: null,
        }}
      />
    );

    expect(screen.getByTestId('cert-shareholder-name')).toHaveTextContent(
      'Subhashree Priyadarshini Mohanty-Choudhury'
    );
    expect(screen.getByText('CIN:—')).toBeInTheDocument();
    expect(screen.getByText('Date of Incorporation-—')).toBeInTheDocument();
    expect(screen.getByText('PAN-—')).toBeInTheDocument();
    expect(screen.getByText('TAN-—')).toBeInTheDocument();
    expect(screen.getByTestId('cert-district')).toHaveTextContent('');
  });
});
