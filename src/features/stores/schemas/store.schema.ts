import { z } from 'zod';

export const storeFormSchema = z
  .object({
    storeName: z.string().trim().min(2, 'Store name must be at least 2 characters').max(150),
    storeCode: z.string().trim().max(32).optional().or(z.literal('')),
    storeType: z.enum(['Retail', 'Warehouse', 'CollectionCentre']),
    addressLine: z.string().trim().min(3, 'Store address is required').max(300),
    stateCode: z.coerce.number().int().positive('State is required'),
    districtCode: z.coerce.number().int().positive('District is required'),
    state: z.string().trim().optional(),
    district: z.string().trim().optional(),
    pinCode: z.string().trim().regex(/^\d{6}$/, 'PIN code must be a valid 6-digit number'),
    managerName: z.string().trim().min(2, 'Store manager name is required').max(150),
    contactNumber: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, 'Contact number must be a valid 10-digit mobile number'),
    email: z.string().trim().email('Enter a valid email address').max(150),
    openingDate: z.string().min(1, 'Opening date is required'),
    capacityValue: z
      .union([z.coerce.number().nonnegative('Capacity cannot be negative'), z.literal('')])
      .optional(),
    capacityUnit: z.string().trim().max(32).optional().or(z.literal('')),
    premisesOption: z.string().trim().max(100).optional().or(z.literal('')),
    customPremises: z.string().trim().max(100).optional().or(z.literal('')),
    status: z.enum(['Active', 'Inactive']),
  })
  .superRefine((data, ctx) => {
    if (data.premisesOption === 'Other' && !data.customPremises?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['customPremises'],
        message: 'Please specify the premises type',
      });
    }
  });

export type StoreFormValues = z.infer<typeof storeFormSchema>;
