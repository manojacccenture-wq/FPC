import React, { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, LayoutDashboard, Printer } from 'lucide-react';
import { Alert, Badge, Button } from '../../../../../shared/components';
import { GlobalLoadingOverlay } from '../../../../../shared/loading';
import { useGetFarmerDetailByIdQuery } from '../../../../../features/farmers/api/farmersApi';
import { FarmerAcknowledgmentSheet } from '../../../../../features/farmers/components/FarmerAcknowledgmentSheet';
import { FarmerRegistrationDocument } from '../../../../../features/farmers/components/print/FarmerRegistrationDocument';
import { PrintPortal } from '../../../../../features/farmers/components/print/PrintPortal';
import { buildFarmerRegistrationDocument } from '../../../../../features/farmers/services/farmerRegistrationDocumentMapper';
import { FARMER_WIZARD_STEPS } from '../../../../../features/farmers/constants/farmerWizardSteps';
import { useGetSurveyByIdQuery } from '../../../../../features/farmer-surveys/api/farmerSurveysApi';
import {
  createEmptySurveyFormValues,
  toSurveyFormValues,
} from '../../../../../features/farmer-surveys/services/surveyFormMapper';
import { useGetPersonBankAccountsQuery } from '../../../../../features/identity/api/identityApi';
import { useFpcLetterhead } from '../../../../../features/fpc/hooks/useFpcLetterhead';
import { useFarmerPhoto } from '../../../../../features/farmers/hooks/useFarmerPhoto';
import { useAppSelector } from '../../../../../app/store/hooks';

/**
 * Post-submission acknowledgement. It only renders the official sheet when the
 * backend record is actually submitted/approved, so a failed submit can never
 * present a false success screen. The printed A4 form is built from persisted
 * records (never from local wizard state), so a reprint always matches the
 * submitted data.
 */
export const FarmerAcknowledgementPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAppSelector((state) => state.auth);
  const letterhead = useFpcLetterhead();

  const { data: farmer, isLoading, isError } = useGetFarmerDetailByIdQuery(id ?? '', { skip: !id });
  const surveyId = farmer?.initialBaselineSurveyId ?? '';
  const { data: survey } = useGetSurveyByIdQuery(surveyId, { skip: !surveyId });
  const personId = farmer?.personId ?? '';
  const { data: bankAccounts = [] } = useGetPersonBankAccountsQuery(personId, { skip: !personId });
  // Persisted portrait: the reprint always shows what the server stored.
  const { photoUrl } = useFarmerPhoto(id);

  const documentModel = useMemo(() => {
    // Persisted survey when available; otherwise the farmer record seeds a blank
    // form so identity/address cells still print while the survey is loading.
    const surveyValues = survey
      ? toSurveyFormValues(survey)
      : createEmptySurveyFormValues({
          serialNo: farmer?.serialNo ?? '',
          state: farmer?.state ?? '',
          district: farmer?.district ?? '',
          unitName: farmer?.unitName ?? '',
          blockName: farmer?.blockName ?? '',
          gramPanchayat: farmer?.gramPanchayat ?? '',
          village: farmer?.village ?? '',
          pinCode: farmer?.pinCode ?? '',
          farmerType: farmer?.typeOfFarmer ?? '',
          totalLandAcres:
            farmer?.totalLandAcres !== undefined && farmer?.totalLandAcres !== null
              ? String(farmer.totalLandAcres)
              : '',
        });

    return buildFarmerRegistrationDocument({
      letterhead,
      photoUrl,
      identity: {
        memberCode: farmer?.memberCode,
        serialNo: farmer?.serialNo,
        fullName: farmer?.fullName,
        fatherOrSpouseName: farmer?.fatherOrSpouseName,
        gender: farmer?.gender,
        dateOfBirth: farmer?.dateOfBirth,
        socialCategory: farmer?.socialCategory,
        mobileNumber: farmer?.mobileNumber,
        maskedAadhaar: farmer?.maskedAadhaar,
        farmerType: farmer?.typeOfFarmer,
        occupation: farmer?.occupation,
        village: farmer?.village,
        postalAddress: farmer?.postalAddress,
        statusLabel: farmer?.status ?? '',
        approvedByUserId: farmer?.approvedByUserId,
        consentAccepted: farmer?.consentAccepted ?? false,
        consentCapturedAtUtc: farmer?.consentCapturedAtUtc,
      },
      survey: surveyValues,
      accounts: bankAccounts.map((account) => ({
        id: account.id,
        bankName: account.bankName,
        branchName: account.branchName,
        accountType: account.accountType,
        accountHolderName: account.accountHolderName,
        maskedAccountNumber: account.maskedAccountNumber,
        ifscCode: account.ifscCode,
      })),
      primaryBankAccountId: farmer?.primaryBankAccountId,
      staffName: currentUser?.fullName ?? null,
    });
  }, [letterhead, photoUrl, farmer, survey, bankAccounts, currentUser?.fullName]);

  if (isLoading) {
    return <GlobalLoadingOverlay isOpen message="Loading submission acknowledgement…" />;
  }

  if (isError || !farmer) {
    return (
      <div className="section-flow space-y-4">
        <Alert tone="danger" variant="soft" size="sm">
          The farmer record could not be loaded, so no acknowledgement can be shown.
        </Alert>
        <Button variant="outline" size="sm" leadingIcon={<ArrowLeft className="w-4 h-4" />} onClick={() => navigate('/fpc/farmers')}>
          Back to Farmers
        </Button>
      </div>
    );
  }

  const isSubmitted = farmer.status === 'Approved' || farmer.status === 'Submitted';

  if (!isSubmitted) {
    return (
      <div className="section-flow space-y-4">
        <Alert tone="warning" variant="soft" size="sm">
          This farmer has not been submitted yet, so there is no official acknowledgement.
        </Alert>
        <Button
          variant="outline"
          size="sm"
          leadingIcon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate(`/fpc/farmers/${farmer.id}`)}
        >
          Return to Registration
        </Button>
      </div>
    );
  }

  return (
    <div className="section-flow space-y-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" leadingIcon={<ArrowLeft className="w-4 h-4" />} onClick={() => navigate('/fpc/farmers')}>
            Back to Farmers
          </Button>
          <Badge variant="success" size="sm">
            {farmer.status}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Printer className="w-4 h-4" />}
            onClick={() => window.print()}
          >
            Print / Save Acknowledgment
          </Button>
          <Button
            variant="primary"
            size="sm"
            leadingIcon={<LayoutDashboard className="w-4 h-4" />}
            onClick={() => navigate('/fpc/dashboard')}
          >
            Return to Dashboard
          </Button>
        </div>
      </div>

      <FarmerAcknowledgmentSheet
        farmer={farmer}
        steps={FARMER_WIZARD_STEPS}
        authorisedRepresentative={farmer.approvedByUserId ? 'FPC Administrator' : null}
      />

      <PrintPortal>
        <FarmerRegistrationDocument model={documentModel} />
      </PrintPortal>
    </div>
  );
};

export default FarmerAcknowledgementPage;
