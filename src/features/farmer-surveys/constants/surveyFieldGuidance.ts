import type { FieldGuidance } from '../../../shared/types/fieldGuidance.types';

/**
 * Centralized field guidance definitions for all nine Baseline Survey sections (01–09).
 * Consumed by SurveyFieldControls via FormField / InfoTooltip.
 */
export const surveyFieldGuidance: Record<string, FieldGuidance> = {
  // Section 01: Profile & Geography
  serialNo: {
    title: 'Serial Number (Manual)',
    description: 'Manual register serial number from the physical FPC baseline survey logbook.',
    expectedFormat: 'Alphanumeric register serial number',
    example: 'REG-2026-042',
  },
  state: {
    title: 'State',
    description: 'State where the farmer resides and carries out primary agricultural operations.',
    expectedFormat: 'Official state name',
    example: 'Karnataka',
  },
  district: {
    title: 'District',
    description: 'Revenue district of the farmer household and farmland.',
    expectedFormat: 'Official district name',
    example: 'Hassan',
  },
  unitName: {
    title: 'Operational Unit (Manual)',
    description: 'Internal FPC operational cluster, centre, or procurement unit assigned to this farmer.',
    expectedFormat: 'Unit or cluster name',
    example: 'Unit 1 - Belur Cluster',
  },
  blockName: {
    title: 'Block / Taluk',
    description: 'Administrative block, taluk, or mandal under the selected district.',
    expectedFormat: 'Block or taluk name',
    example: 'Belur',
  },
  gramPanchayat: {
    title: 'Gram Panchayat',
    description: 'Local village self-government body covering the farmer residence.',
    expectedFormat: 'Gram Panchayat name',
    example: 'Halebeedu GP',
  },
  village: {
    title: 'Village',
    description: 'Primary village or hamlet where the farmer resides.',
    expectedFormat: 'Village name',
    example: 'Halebeedu',
    isRequired: true,
  },
  pinCode: {
    title: 'PIN Code',
    description: '6-digit Indian postal index number for the village.',
    expectedFormat: '6 numeric digits',
    example: '573121',
  },
  farmerType: {
    title: 'Type of Farmer (Manual)',
    description: 'Classification of the farmer based on landholding size or cooperative category.',
    expectedFormat: 'e.g. Marginal, Small, Medium, Large, Landless',
    example: 'Small Farmer',
  },

  // Section 02: Land Holding & Irrigation
  totalLandAcres: {
    title: 'Total Land Holding (Acres)',
    description: 'Total agricultural land operated by the farmer household in acres.',
    expectedFormat: 'Non-negative decimal in acres',
    example: '4.50',
  },
  ownLandAcres: {
    title: 'Own Land (Acres)',
    description: 'Agricultural land legally owned by the farmer or household.',
    expectedFormat: 'Non-negative decimal in acres',
    example: '3.50',
  },
  leasedInAcres: {
    title: 'Leased In (Acres)',
    description: 'Additional land taken on lease or tenancy for cultivation.',
    expectedFormat: 'Non-negative decimal in acres',
    example: '1.00',
  },
  leasedOutAcres: {
    title: 'Leased Out (Acres)',
    description: 'Owned land leased out to other cultivators.',
    expectedFormat: 'Non-negative decimal in acres',
    example: '0',
  },
  irrigatedAcres: {
    title: 'Irrigated Area (Acres)',
    description: 'Portion of operated land with reliable irrigation access.',
    expectedFormat: 'Non-negative decimal in acres',
    example: '2.50',
  },
  rainfedAcres: {
    title: 'Rainfed Area (Acres)',
    description: 'Portion of operated land dependent solely on seasonal rainfall.',
    expectedFormat: 'Non-negative decimal in acres',
    example: '2.00',
  },
  primaryIrrigationSource: {
    title: 'Primary Irrigation Source',
    description: 'Main source of water used for irrigating crops.',
    expectedFormat: 'e.g. Borewell, Canal, Open Well, Tank, River Lift',
    example: 'Borewell',
  },
  secondaryIrrigationSource: {
    title: 'Secondary Irrigation Source',
    description: 'Backup or seasonal irrigation source if available.',
    expectedFormat: 'e.g. Farm Pond, Rainwater Harvesting, Canal',
    example: 'Farm Pond',
  },
  soilType: {
    title: 'Soil Type',
    description: 'Predominant soil texture or classification of the farmland.',
    expectedFormat: 'e.g. Red Loam, Black Cotton, Sandy Loam, Alluvial',
    example: 'Red Loam',
  },
  landRemarks: {
    title: 'Land Remarks',
    description: 'Additional notes on land fragmentation, soil health, or water availability.',
    expectedFormat: 'Free text (optional)',
  },

  // Section 03: Crop Cultivation
  cropSeason: {
    title: 'Season',
    description: 'Cropping season during which the crop is cultivated.',
    expectedFormat: 'Kharif, Rabi, Zaid / Summer, or Perennial',
    isRequired: true,
  },
  cropName: {
    title: 'Crop Name',
    description: 'Common name of the cultivated crop.',
    expectedFormat: 'Crop name',
    example: 'Paddy',
    isRequired: true,
  },
  cropVariety: {
    title: 'Variety',
    description: 'Specific seed variety or hybrid cultivated.',
    expectedFormat: 'Seed variety name',
    example: 'Sona Masoori',
  },
  cropAreaAcres: {
    title: 'Area (Acres)',
    description: 'Area sown under this crop during the selected season.',
    expectedFormat: 'Non-negative decimal in acres',
    example: '2.00',
  },
  estimatedYieldQuintals: {
    title: 'Estimated Yield (Qtl)',
    description: 'Total expected harvest quantity in quintals (1 Quintal = 100 kg).',
    expectedFormat: 'Non-negative decimal in quintals',
    example: '40',
  },
  marketableSurplusQuintals: {
    title: 'Marketable Surplus (Qtl)',
    description: 'Quantity available for sale through the FPC after household consumption and seed retention.',
    expectedFormat: 'Non-negative decimal in quintals',
    example: '32',
  },
  cropRemarks: {
    title: 'Crop Remarks',
    description: 'Optional notes on pest incidence, input usage, or crop quality.',
    expectedFormat: 'Free text (optional)',
  },

  // Section 04: Livestock & Poultry
  animalType: {
    title: 'Animal Type',
    description: 'Species or category of livestock or poultry reared.',
    expectedFormat: 'e.g. Cow, Buffalo, Goat, Sheep, Poultry',
    example: 'Cow',
    isRequired: true,
  },
  breed: {
    title: 'Breed',
    description: 'Specific breed of the animal or poultry.',
    expectedFormat: 'e.g. Gir, HF Cross, Murrah, Osmanabadi',
    example: 'Gir',
  },
  livestockCount: {
    title: 'Count',
    description: 'Total number of animals of this type and breed owned by the household.',
    expectedFormat: 'Whole number',
    example: '3',
  },
  shedType: {
    title: 'Shed Type',
    description: 'Housing structure provided for the livestock.',
    expectedFormat: 'e.g. Pucca, Semi-Pucca, Kutcha, Open Grazing',
    example: 'Semi-Pucca',
  },
  livestockPurpose: {
    title: 'Purpose',
    description: 'Primary economic purpose of rearing this livestock.',
    expectedFormat: 'e.g. Dairy, Meat, Eggs, Draught, Breeding',
    example: 'Dairy',
  },
  livestockAnnualIncomeInr: {
    title: 'Annual Income (INR)',
    description: 'Estimated gross annual income earned from this livestock category in Indian Rupees.',
    expectedFormat: 'Non-negative amount in INR',
    example: '120000',
  },
  isVaccinated: {
    title: 'Vaccination Up to Date',
    description: 'Indicates whether routine vaccinations (FMD, HS, BQ, etc.) are current for these animals.',
    expectedFormat: 'Checked if vaccinated',
  },

  // Section 05: Plantation & Horticulture
  hasPlantation: {
    title: 'Plantation / Horticulture',
    description: 'Select Yes if the farmer maintains perennial orchards, fruit trees, or commercial plantations.',
    expectedFormat: 'Yes or No',
  },
  plantationAcres: {
    title: 'Plantation Area (Acres)',
    description: 'Total land area covered by orchard or plantation crops.',
    expectedFormat: 'Non-negative decimal in acres',
    example: '1.50',
  },
  primarySpecies: {
    title: 'Primary Species',
    description: 'Main horticultural or plantation tree species grown.',
    expectedFormat: 'e.g. Mango, Coconut, Arecanut, Coffee, Banana',
    example: 'Mango (Alphonso)',
  },
  treesCount: {
    title: 'Trees Count',
    description: 'Total number of standing plantation trees.',
    expectedFormat: 'Whole number',
    example: '150',
  },
  isDripIrrigated: {
    title: 'Drip Irrigation Installed',
    description: 'Check if micro-irrigation or drip lines are installed in the plantation.',
    expectedFormat: 'Checked if installed',
  },
  plantationRemarks: {
    title: 'Plantation Remarks',
    description: 'Optional notes on tree age, intercropping, or yield.',
    expectedFormat: 'Free text (optional)',
  },

  // Section 06: Pond & Fish Farming
  hasAquaculture: {
    title: 'Fish Farming / Pond Aquaculture',
    description: 'Select Yes if the farmer practises inland fish farming or pond aquaculture.',
    expectedFormat: 'Yes or No',
  },
  pondCount: {
    title: 'Pond Count',
    description: 'Number of aquaculture ponds managed by the farmer.',
    expectedFormat: 'Whole number',
    example: '1',
  },
  waterSurfaceAcres: {
    title: 'Water Surface (Acres)',
    description: 'Total water spread area across all aquaculture ponds.',
    expectedFormat: 'Non-negative decimal in acres',
    example: '0.75',
  },
  fishSpecies: {
    title: 'Fish Species',
    description: 'Primary fish or prawn species cultured in the pond.',
    expectedFormat: 'e.g. Rohu, Catla, Mrigal, Tilapia',
    example: 'Rohu & Catla',
  },
  ownershipType: {
    title: 'Ownership Type',
    description: 'Whether the pond is individually owned, leased, or community-shared.',
    expectedFormat: 'e.g. Owned, Leased, Community',
    example: 'Owned',
  },
  annualYieldKg: {
    title: 'Annual Yield (Kg)',
    description: 'Estimated annual fish harvest in kilograms.',
    expectedFormat: 'Non-negative decimal in kg',
    example: '800',
  },
  pondRemarks: {
    title: 'Pond Remarks',
    description: 'Optional notes on water quality, fingerling source, or feed.',
    expectedFormat: 'Free text (optional)',
  },

  // Section 07: Allied Activities
  activityName: {
    title: 'Activity Name',
    description: 'Non-farm or allied agricultural enterprise practised by the household.',
    expectedFormat: 'e.g. Apiculture, Mushroom Cultivation, Vermicompost, Sericulture',
    example: 'Apiculture (Beekeeping)',
    isRequired: true,
  },
  involvementLevel: {
    title: 'Involvement Level',
    description: 'Degree of household engagement in this allied activity.',
    expectedFormat: 'e.g. Full-time, Part-time, Seasonal',
    example: 'Seasonal',
  },
  alliedAnnualIncomeInr: {
    title: 'Annual Income (INR)',
    description: 'Estimated annual income earned from this allied activity in Indian Rupees.',
    expectedFormat: 'Non-negative amount in INR',
    example: '35000',
  },
  alliedRemarks: {
    title: 'Allied Activity Remarks',
    description: 'Optional notes on training, equipment, or market linkage.',
    expectedFormat: 'Free text (optional)',
  },

  // Section 08: Agroforestry & Forest Produce NTFP
  treeSpecies: {
    title: 'Agroforestry Tree Species',
    description: 'Timber, fodder, or multipurpose tree species grown along bunds or agroforestry plots.',
    expectedFormat: 'Comma-separated tree species',
    example: 'Teak, Bamboo, Neem',
  },
  ntfpActivities: {
    title: 'NTFP Collection Activities',
    description: 'Non-Timber Forest Products collected, processed, or sold by the household.',
    expectedFormat: 'Comma-separated forest produce items',
    example: 'Wild honey, Mahua flower, Tendupatta',
  },

  // Section 09: Dairy & Milk Production
  dairyDetails: {
    title: 'Dairy Details',
    description: 'Summary of milch animals, dairy shed setup, and milk cooperative membership.',
    expectedFormat: 'Free text summary',
    example: '4 Gir cows, 2 Murrah buffaloes, local milk society member',
  },
  estimatedDailyOutput: {
    title: 'Estimated Outputs (Litre / Day)',
    description: 'Average total daily milk production across all lactating animals.',
    expectedFormat: 'Litres per day',
    example: '25-30 litres/day',
  },
};
