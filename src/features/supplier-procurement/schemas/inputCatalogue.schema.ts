import { z } from 'zod';
import {
  INPUT_PRODUCT_CATEGORIES,
  INPUT_UNITS,
} from '../constants/catalogueCategories';

export const inputProductSchema = z.object({
  commodityId: z.string().trim().min(1, 'Select an active commodity.'),
  name: z
    .string()
    .trim()
    .min(1, 'Product name is required.')
    .max(200, 'Product name cannot exceed 200 characters.'),
  category: z.enum(
    INPUT_PRODUCT_CATEGORIES as unknown as [
      'Seeds',
      'Fertiliser',
      'Pesticide',
      'Equipment',
      'Tools',
      'FarmingInputs',
    ]
  ),
  unit: z.enum(INPUT_UNITS as unknown as [string, ...string[]]),
  packDescription: z
    .string()
    .trim()
    .min(1, 'Pack description is required.')
    .max(150, 'Pack description cannot exceed 150 characters.'),
  isActive: z.boolean(),
});

export type InputProductFormValues = z.infer<typeof inputProductSchema>;

export const linkSupplierSchema = z.object({
  supplierId: z.string().trim().min(1, 'Select an active supplier.'),
  supplierSku: z
    .string()
    .trim()
    .max(64, 'Supplier SKU cannot exceed 64 characters.')
    .optional()
    .or(z.literal('')),
  unitPrice: z
    .number({ error: 'Unit price must be a valid number.' })
    .gt(0, 'Unit price must be greater than zero.'),
  isPreferred: z.boolean(),
});

export type LinkSupplierFormValues = z.infer<typeof linkSupplierSchema>;

export const addBatchSchema = z.object({
  supplierId: z.string().trim().optional().or(z.literal('')),
  batchNumber: z
    .string()
    .trim()
    .min(1, 'Batch number is required.')
    .max(80, 'Batch number cannot exceed 80 characters.'),
  expiryDate: z.string().trim().optional().or(z.literal('')),
  availableQuantity: z
    .number({ error: 'Available quantity must be a valid number.' })
    .min(0, 'Available quantity cannot be negative.'),
});

export type AddBatchFormValues = z.infer<typeof addBatchSchema>;
