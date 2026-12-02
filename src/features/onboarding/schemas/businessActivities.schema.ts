import { z } from 'zod';
import {
  requiredString,
  dateStringSchema,
} from '../../../shared/validation/schemas';

const catalogUuidSchema = z
  .string()
  .trim()
  .uuid('Select a valid entry from the approved master catalog');

export const businessActivitiesSchema = z
  .object({
    sectorIds: z.array(catalogUuidSchema),
    primaryActivityIds: z
      .array(catalogUuidSchema)
      .min(1, 'Select at least one primary business activity'),
    otherActivityIds: z.array(catalogUuidSchema),
    commodityIds: z
      .array(catalogUuidSchema)
      .min(1, 'Select at least one commodity from the master catalog'),
    focusedCommodityIds: z.array(catalogUuidSchema),
    // Server/UI display-label mirrors (never authoritative without IDs)
    sectors: z.array(z.string()).optional(),
    primaryActivity: z.union([z.array(z.string()), z.string()]).optional(),
    otherActivities: z.array(z.string()).optional(),
    commoditiesHandled: z.union([z.array(z.string()), z.string()]).optional(),
    focusedCommodities: z.array(z.string()).optional(),
    commencementDate: dateStringSchema('Date of commencement'),
    targetFarmers: requiredString('Target farmers enrolment'),
    villagesCovered: requiredString('Villages covered'),
    activityScope: requiredString('Activity scope & operational description'),
  })
  .superRefine((data, ctx) => {
    const primarySet = new Set(data.primaryActivityIds);
    if (data.otherActivityIds.some((id) => primarySet.has(id))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['otherActivityIds'],
        message: 'Activities already selected as Primary Business cannot be repeated in Other Business.',
      });
    }

    const commoditySet = new Set(data.commodityIds);
    if (data.focusedCommodityIds.some((id) => !commoditySet.has(id))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['focusedCommodityIds'],
        message: 'Focused produce can only include commodities already selected by the FPC.',
      });
    }
  });

export type BusinessActivitiesFormValues = z.infer<typeof businessActivitiesSchema>;
