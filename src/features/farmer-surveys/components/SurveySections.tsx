import React from 'react';
import { useFieldArray, useWatch, type Control, type FieldErrors, type UseFormSetValue } from 'react-hook-form';
import { RepeatableRecordList, WizardSectionCard } from '../../../shared/components/wizard';
import { LgdStateDistrictFields } from '../../locations/components/LgdStateDistrictFields';
import { SEASON_OPTIONS, SURVEY_SECTION_IDS } from '../constants/surveySections';
import { surveyFieldGuidance } from '../constants/surveyFieldGuidance';
import type { SurveyFormValues } from '../schemas/surveyForm.schema';
import {
  createEmptyAlliedRow,
  createEmptyCropRow,
  createEmptyLivestockRow,
  createEmptyProduceRow,
} from '../services/surveyFormMapper';
import {
  SurveyCheckboxField,
  SurveySelectField,
  SurveyTextField,
  SurveyYesNoField,
} from './SurveyFieldControls';

export interface SurveySectionBodyProps {
  control: Control<SurveyFormValues>;
  setValue?: UseFormSetValue<SurveyFormValues>;
  errors?: FieldErrors<SurveyFormValues>;
  readOnly?: boolean;
  /** Host-provided sign-off area (documents, consent) rendered inside section 09. */
  sectionNineSlot?: React.ReactNode;
}

/** Section 01 — exactly the nine profile/geography fields the register captures. */
const ProfileSection: React.FC<SurveySectionBodyProps> = ({
  control,
  setValue,
  errors,
  readOnly = false,
}) => (
  <WizardSectionCard
    title="01 · Profile & Geography"
    subtitle="Register serial, operational unit and location details for this survey version."
  >
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <SurveyTextField control={control} readOnly={readOnly} name="serialNo" label="Serial Number (Manual)" placeholder="Optional register serial #" guidance={surveyFieldGuidance.serialNo} />
      {setValue ? (
        <LgdStateDistrictFields
          control={control}
          setValue={setValue}
          stateId="survey-state"
          districtId="survey-district"
          stateCodeName="stateCode"
          stateNameField="state"
          districtCodeName="districtCode"
          districtNameField="district"
          required={false}
          disabled={readOnly}
          stateError={errors?.state?.message || errors?.stateCode?.message}
          districtError={errors?.district?.message || errors?.districtCode?.message}
        />
      ) : (
        <>
          <SurveyTextField control={control} readOnly={readOnly} name="state" label="State" guidance={surveyFieldGuidance.state} />
          <SurveyTextField control={control} readOnly={readOnly} name="district" label="District" guidance={surveyFieldGuidance.district} />
        </>
      )}
      <SurveyTextField control={control} readOnly={readOnly} name="unitName" label="Operational Unit (Manual)" placeholder="e.g. Unit 1, Block East" guidance={surveyFieldGuidance.unitName} />
      <SurveyTextField control={control} readOnly={readOnly} name="blockName" label="Block / Taluk" guidance={surveyFieldGuidance.blockName} />
      <SurveyTextField control={control} readOnly={readOnly} name="gramPanchayat" label="Gram Panchayat" guidance={surveyFieldGuidance.gramPanchayat} />
      <SurveyTextField control={control} readOnly={readOnly} name="village" label="Village" guidance={surveyFieldGuidance.village} />
      <SurveyTextField control={control} readOnly={readOnly} name="pinCode" label="PIN Code" placeholder="6-digit PIN" guidance={surveyFieldGuidance.pinCode} />
      <SurveyTextField control={control} readOnly={readOnly} name="farmerType" label="Type of Farmer (Manual)" placeholder="e.g. Small Farmer, Marginal Farmer" guidance={surveyFieldGuidance.farmerType} />
    </div>
  </WizardSectionCard>
);

/** Section 02 — land holding and irrigation (kept as-is, plus the survey's total land figure). */
const LandSection: React.FC<SurveySectionBodyProps> = ({ control, readOnly = false }) => (
  <WizardSectionCard
    title="02 · Land Holding & Irrigation"
    subtitle="Owned, leased, irrigated and rainfed area with the soil profile."
  >
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <SurveyTextField control={control} readOnly={readOnly} name="totalLandAcres" label="Total Land Holding (Acres)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.totalLandAcres} />
      <SurveyTextField control={control} readOnly={readOnly} name="landIrrigation.ownLandAcres" label="Own Land (Acres)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.ownLandAcres} />
      <SurveyTextField control={control} readOnly={readOnly} name="landIrrigation.leasedInAcres" label="Leased In (Acres)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.leasedInAcres} />
      <SurveyTextField control={control} readOnly={readOnly} name="landIrrigation.leasedOutAcres" label="Leased Out (Acres)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.leasedOutAcres} />
      <SurveyTextField control={control} readOnly={readOnly} name="landIrrigation.irrigatedAcres" label="Irrigated Area (Acres)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.irrigatedAcres} />
      <SurveyTextField control={control} readOnly={readOnly} name="landIrrigation.rainfedAcres" label="Rainfed Area (Acres)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.rainfedAcres} />
      <SurveyTextField control={control} readOnly={readOnly} name="landIrrigation.primaryIrrigationSource" label="Primary Irrigation Source" guidance={surveyFieldGuidance.primaryIrrigationSource} />
      <SurveyTextField control={control} readOnly={readOnly} name="landIrrigation.secondaryIrrigationSource" label="Secondary Irrigation Source" guidance={surveyFieldGuidance.secondaryIrrigationSource} />
      <SurveyTextField control={control} readOnly={readOnly} name="landIrrigation.soilType" label="Soil Type" guidance={surveyFieldGuidance.soilType} />
    </div>
    <SurveyTextField control={control} readOnly={readOnly} name="landIrrigation.remarks" label="Land Remarks" placeholder="Optional observations" guidance={surveyFieldGuidance.landRemarks} />
  </WizardSectionCard>
);

/** Section 03 — repeatable crop records (RHF `useFieldArray` supplies stable row keys). */
const CropsSection: React.FC<SurveySectionBodyProps> = ({ control, readOnly = false }) => {
  const crops = useFieldArray({ control, name: 'crops' });

  return (
    <WizardSectionCard title="03 · Crop Cultivation" subtitle="Season-wise crops, area and yield for this survey year.">
      <RepeatableRecordList
        items={crops.fields}
        getKey={(item) => item.id}
        readOnly={readOnly}
        itemLabel="Crop Record"
        addLabel="Add Crop Record"
        emptyTitle="No crop records added yet"
        emptyDescription="Add one row per season/crop combination."
        onAdd={() => crops.append(createEmptyCropRow())}
        onRemove={(index) => crops.remove(index)}
        renderItem={(_item, index) => (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <SurveySelectField control={control} readOnly={readOnly} name={`crops.${index}.season`} label="Season" options={SEASON_OPTIONS} guidance={surveyFieldGuidance.cropSeason} />
            <SurveyTextField control={control} readOnly={readOnly} name={`crops.${index}.cropName`} label="Crop Name" guidance={surveyFieldGuidance.cropName} />
            <SurveyTextField control={control} readOnly={readOnly} name={`crops.${index}.variety`} label="Variety" guidance={surveyFieldGuidance.cropVariety} />
            <SurveyTextField control={control} readOnly={readOnly} name={`crops.${index}.areaAcres`} label="Area (Acres)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.cropAreaAcres} />
            <SurveyTextField control={control} readOnly={readOnly} name={`crops.${index}.estimatedYieldQuintals`} label="Estimated Yield (Qtl)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.estimatedYieldQuintals} />
            <SurveyTextField control={control} readOnly={readOnly} name={`crops.${index}.marketableSurplusQuintals`} label="Marketable Surplus (Qtl)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.marketableSurplusQuintals} />
            <SurveyTextField control={control} readOnly={readOnly} name={`crops.${index}.remarks`} label="Remarks" guidance={surveyFieldGuidance.cropRemarks} />
          </div>
        )}
      />
    </WizardSectionCard>
  );
};

/** Section 04 — repeatable livestock records, including the new Purpose column. */
const LivestockSection: React.FC<SurveySectionBodyProps> = ({ control, readOnly = false }) => {
  const livestocks = useFieldArray({ control, name: 'livestocks' });

  return (
    <WizardSectionCard title="04 · Livestock & Poultry" subtitle="Animals, purpose, vaccination status and annual income.">
      <RepeatableRecordList
        items={livestocks.fields}
        getKey={(item) => item.id}
        readOnly={readOnly}
        itemLabel="Livestock Record"
        addLabel="Add Livestock Record"
        emptyTitle="No livestock records added yet"
        emptyDescription="Add one row per animal type."
        onAdd={() => livestocks.append(createEmptyLivestockRow())}
        onRemove={(index) => livestocks.remove(index)}
        renderItem={(_item, index) => (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <SurveyTextField control={control} readOnly={readOnly} name={`livestocks.${index}.animalType`} label="Animal Type" guidance={surveyFieldGuidance.animalType} />
            <SurveyTextField control={control} readOnly={readOnly} name={`livestocks.${index}.breed`} label="Breed" guidance={surveyFieldGuidance.breed} />
            <SurveyTextField control={control} readOnly={readOnly} name={`livestocks.${index}.count`} label="Count" type="number" min="0" guidance={surveyFieldGuidance.livestockCount} />
            <SurveyTextField control={control} readOnly={readOnly} name={`livestocks.${index}.shedType`} label="Shed Type" guidance={surveyFieldGuidance.shedType} />
            <SurveyTextField
              control={control}
              readOnly={readOnly}
              name={`livestocks.${index}.purpose`}
              label="Purpose"
              helperText="e.g. Dairy, Meat, Eggs"
              guidance={surveyFieldGuidance.livestockPurpose}
            />
            <SurveyTextField control={control} readOnly={readOnly} name={`livestocks.${index}.annualIncomeInr`} label="Annual Income (INR)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.livestockAnnualIncomeInr} />
            <div className="md:col-span-3">
              <SurveyCheckboxField control={control} readOnly={readOnly} name={`livestocks.${index}.isVaccinated`} label="Vaccination up to date" guidance={surveyFieldGuidance.isVaccinated} />
            </div>
          </div>
        )}
      />
    </WizardSectionCard>
  );
};

/** Section 05 — plantation row exists only when the operator answers Yes. */
const PlantationSection: React.FC<SurveySectionBodyProps> = ({ control, readOnly = false }) => (
  <WizardSectionCard title="05 · Plantation & Horticulture" subtitle="Orchard area, species, tree count and drip irrigation.">
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <SurveyYesNoField control={control} readOnly={readOnly} name="hasPlantation" label="Does the farmer have plantation / horticulture?" guidance={surveyFieldGuidance.hasPlantation} />
    </div>
    <PlantationFields control={control} readOnly={readOnly} />
  </WizardSectionCard>
);

const PlantationFields: React.FC<SurveySectionBodyProps> = ({ control, readOnly = false }) => {
  const hasPlantation = useWatch({ control, name: 'hasPlantation' });
  return hasPlantation ? (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SurveyTextField control={control} readOnly={readOnly} name="plantation.plantationAcres" label="Plantation Area (Acres)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.plantationAcres} />
        <SurveyTextField control={control} readOnly={readOnly} name="plantation.primarySpecies" label="Primary Species" guidance={surveyFieldGuidance.primarySpecies} />
        <SurveyTextField control={control} readOnly={readOnly} name="plantation.treesCount" label="Trees Count" type="number" min="0" guidance={surveyFieldGuidance.treesCount} />
      </div>
      <SurveyCheckboxField control={control} readOnly={readOnly} name="plantation.isDripIrrigated" label="Drip irrigation installed" guidance={surveyFieldGuidance.isDripIrrigated} />
      <SurveyTextField control={control} readOnly={readOnly} name="plantation.remarks" label="Plantation Remarks" placeholder="Optional observations" guidance={surveyFieldGuidance.plantationRemarks} />
    </>
  ) : null;
};

/** Section 06 — pond/fish farming. The answer reuses the dedicated aquaculture table (no new column). */
const AquacultureSection: React.FC<SurveySectionBodyProps> = ({ control, readOnly = false }) => (
  <WizardSectionCard title="06 · Pond & Fish Farming" subtitle="Pond count, water surface, species and annual yield.">
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <SurveyYesNoField
        control={control}
        readOnly={readOnly}
        name="hasAquaculture"
        label="Does the farmer practise fish farming / pond aquaculture?"
        helperText="Answering No removes the pond record from this survey version."
        guidance={surveyFieldGuidance.hasAquaculture}
      />
    </div>
    <AquacultureFields control={control} readOnly={readOnly} />
  </WizardSectionCard>
);

const AquacultureFields: React.FC<SurveySectionBodyProps> = ({ control, readOnly = false }) => {
  const hasAquaculture = useWatch({ control, name: 'hasAquaculture' });
  return hasAquaculture ? (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SurveyTextField control={control} readOnly={readOnly} name="aquaculturePond.pondCount" label="Pond Count" type="number" min="0" guidance={surveyFieldGuidance.pondCount} />
        <SurveyTextField control={control} readOnly={readOnly} name="aquaculturePond.waterSurfaceAcres" label="Water Surface (Acres)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.waterSurfaceAcres} />
        <SurveyTextField control={control} readOnly={readOnly} name="aquaculturePond.fishSpecies" label="Fish Species" guidance={surveyFieldGuidance.fishSpecies} />
        <SurveyTextField control={control} readOnly={readOnly} name="aquaculturePond.ownershipType" label="Ownership Type" guidance={surveyFieldGuidance.ownershipType} />
        <SurveyTextField control={control} readOnly={readOnly} name="aquaculturePond.annualYieldKg" label="Annual Yield (Kg)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.annualYieldKg} />
      </div>
      <SurveyTextField control={control} readOnly={readOnly} name="aquaculturePond.remarks" label="Pond Remarks" placeholder="Optional observations" guidance={surveyFieldGuidance.pondRemarks} />
    </>
  ) : null;
};

/** Section 07 — repeatable allied / non-farm activities. */
const AlliedSection: React.FC<SurveySectionBodyProps> = ({ control, readOnly = false }) => {
  const allied = useFieldArray({ control, name: 'alliedActivities' });

  return (
    <WizardSectionCard title="07 · Allied Activities" subtitle="Mushroom, apiculture, dairy-adjacent and other non-farm income.">
      <RepeatableRecordList
        items={allied.fields}
        getKey={(item) => item.id}
        readOnly={readOnly}
        itemLabel="Activity"
        addLabel="Add Activity"
        emptyTitle="No allied activities added yet"
        onAdd={() => allied.append(createEmptyAlliedRow())}
        onRemove={(index) => allied.remove(index)}
        renderItem={(_item, index) => (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <SurveyTextField control={control} readOnly={readOnly} name={`alliedActivities.${index}.activityName`} label="Activity Name" guidance={surveyFieldGuidance.activityName} />
            <SurveyTextField control={control} readOnly={readOnly} name={`alliedActivities.${index}.involvementLevel`} label="Involvement Level" guidance={surveyFieldGuidance.involvementLevel} />
            <SurveyTextField control={control} readOnly={readOnly} name={`alliedActivities.${index}.annualIncomeInr`} label="Annual Income (INR)" type="number" step="0.01" min="0" guidance={surveyFieldGuidance.alliedAnnualIncomeInr} />
            <SurveyTextField control={control} readOnly={readOnly} name={`alliedActivities.${index}.remarks`} label="Remarks" guidance={surveyFieldGuidance.alliedRemarks} />
          </div>
        )}
      />
    </WizardSectionCard>
  );
};

/** Section 08 — Agroforestry & Forest Produce NTFP */
const AgroforestrySection: React.FC<SurveySectionBodyProps> = ({ control, readOnly = false }) => {
  const produceDetails = useFieldArray({ control, name: 'produceDetails' });

  return (
    <WizardSectionCard
      title="08 · Agroforestry & Forest Produce NTFP"
      subtitle="Tree species and forest produce collection details"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <SurveyTextField
          control={control}
          readOnly={readOnly}
          name="agroforestry.treeSpecies"
          label="Agroforestry Tree Species"
          placeholder="e.g. Teak, Bamboo, Neem, Subabul, Eucalyptus"
          helperText="Tree species planted or cultivated on farm boundaries or agroforestry plots"
          guidance={surveyFieldGuidance.treeSpecies}
        />
        <SurveyTextField
          control={control}
          readOnly={readOnly}
          name="agroforestry.ntfpActivities"
          label="NTFP Collection Activities"
          placeholder="e.g. Mahua flower, Sal seeds, Tendupatta, Lac, Wild honey"
          helperText="Non-Timber Forest Products collected, processed or traded"
          guidance={surveyFieldGuidance.ntfpActivities}
        />
      </div>

      <RepeatableRecordList
        items={produceDetails.fields}
        getKey={(item) => item.id}
        readOnly={readOnly}
        itemLabel="Produce Record"
        addLabel="Add Produce Record"
        emptyTitle="No produce records added yet"
        emptyDescription="Add one row per forest produce or agroforestry product."
        onAdd={() => produceDetails.append(createEmptyProduceRow())}
        onRemove={(index) => produceDetails.remove(index)}
        renderItem={(_item, index) => (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <SurveyTextField
              control={control}
              readOnly={readOnly}
              name={`produceDetails.${index}.produceCriteria`}
              label="Produce Criteria"
              placeholder="e.g. NTFP, Timber, Fruit"
            />
            <SurveyTextField
              control={control}
              readOnly={readOnly}
              name={`produceDetails.${index}.produceName`}
              label="Product / Produce Name"
              placeholder="e.g. Sal seeds, Honey, Tamarind"
            />
            <SurveyTextField
              control={control}
              readOnly={readOnly}
              name={`produceDetails.${index}.estimatedQuantity`}
              label="Estimated Quantity"
              type="number"
              step="0.01"
              min="0"
            />
            <SurveySelectField
              control={control}
              readOnly={readOnly}
              name={`produceDetails.${index}.quantityUnit`}
              label="Quantity Unit"
              options={[
                { value: 'Kg', label: 'Kg' },
                { value: 'No.', label: 'No.' },
                { value: 'Bundle', label: 'Bundle' },
              ]}
            />
            <SurveyTextField
              control={control}
              readOnly={readOnly}
              name={`produceDetails.${index}.saleRate`}
              label="Sale Rate (INR)"
              type="number"
              step="0.01"
              min="0"
            />
            <SurveyTextField
              control={control}
              readOnly={readOnly}
              name={`produceDetails.${index}.marketBuyerName`}
              label="Market / Buyer Name"
              placeholder="Optional buyer or mandi"
            />
            <SurveyTextField
              control={control}
              readOnly={readOnly}
              name={`produceDetails.${index}.treesPlantsCount`}
              label="Trees / Plants Count"
              type="number"
              min="0"
            />
          </div>
        )}
      />
    </WizardSectionCard>
  );
};

/** Section 09 — Dairy & Milk Production plus host's document/consent sign-off */
const DairySection: React.FC<SurveySectionBodyProps> = ({ control, readOnly = false, sectionNineSlot }) => (
  <WizardSectionCard
    title="09 · Dairy & Milk Production"
    subtitle="Dairy details, daily output and survey sign-off"
  >
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
      <SurveyTextField
        control={control}
        readOnly={readOnly}
        name="dairy.dairyDetails"
        label="Dairy Details"
        placeholder="e.g. 4 Gir cows, 2 Murrah buffaloes, local milk cooperative member"
        helperText="Details of dairy animals, shed type, or dairy equipment"
        guidance={surveyFieldGuidance.dairyDetails}
      />
      <SurveyTextField
        control={control}
        readOnly={readOnly}
        name="dairy.estimatedDailyOutput"
        label="Estimated Outputs (Litre / Day)"
        placeholder="e.g. 25-30 litres/day"
        helperText="Estimated daily milk production across all milch animals"
        guidance={surveyFieldGuidance.estimatedDailyOutput}
      />
    </div>
    {sectionNineSlot}
  </WizardSectionCard>
);

export interface SurveySectionBodySwitchProps extends SurveySectionBodyProps {
  sectionId: string;
}

/**
 * Renders the active sub-section body. Section ids come from `SURVEY_SECTION_IDS`, so the
 * standalone survey page and farmer registration Step 2 always render the same definitions.
 */
export const SurveySectionBodySwitch: React.FC<SurveySectionBodySwitchProps> = ({ sectionId, ...props }) => {
  switch (sectionId) {
    case SURVEY_SECTION_IDS.LAND:
      return <LandSection {...props} />;
    case SURVEY_SECTION_IDS.CROPS:
      return <CropsSection {...props} />;
    case SURVEY_SECTION_IDS.LIVESTOCK:
      return <LivestockSection {...props} />;
    case SURVEY_SECTION_IDS.PLANTATION:
      return <PlantationSection {...props} />;
    case SURVEY_SECTION_IDS.AQUACULTURE:
      return <AquacultureSection {...props} />;
    case SURVEY_SECTION_IDS.ALLIED:
      return <AlliedSection {...props} />;
    case SURVEY_SECTION_IDS.AGROFORESTRY:
      return <AgroforestrySection {...props} />;
    case SURVEY_SECTION_IDS.DAIRY:
      return <DairySection {...props} />;
    case SURVEY_SECTION_IDS.PROFILE:
    default:
      return <ProfileSection {...props} />;
  }
};
