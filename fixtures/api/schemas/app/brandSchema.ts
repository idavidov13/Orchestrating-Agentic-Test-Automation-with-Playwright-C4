import { z } from 'zod/v4';
import type { output as zOutput } from 'zod/v4';

/*
 * Source: docs/openAPI.json, components/schemas/BrandResponse
 * (GET /brands, operationId getBrands).
 * The contract lists no required properties, so every field is optional.
 */

/**
 * Schema for a single brand.
 */
export const BrandResponseSchema = z.strictObject({
    id: z.string().optional(),
    name: z.string().optional(),
    slug: z.string().optional(),
});

/**
 * Schema for the GET /brands response: an array of brands.
 */
export const BrandListResponseSchema = z.array(BrandResponseSchema);

// Type exports
export type BrandResponse = zOutput<typeof BrandResponseSchema>;
export type BrandListResponse = zOutput<typeof BrandListResponseSchema>;
