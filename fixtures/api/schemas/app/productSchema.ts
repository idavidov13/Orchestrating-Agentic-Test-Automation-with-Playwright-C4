import { z } from 'zod/v4';
import type { output as zOutput } from 'zod/v4';
import { BrandResponseSchema } from './brandSchema';

/*
 * Source: docs/openAPI.json, components/schemas ProductRequest,
 * ProductResponse, CategoryResponse, ImageResponse, the inline
 * PaginatedProductResponse of GET /products and
 * components/responses/UpdateResponse.
 * The contract lists no required properties, so every field is optional.
 */

/**
 * Schema for a category nested in a product (components/schemas/CategoryResponse).
 */
export const CategoryResponseSchema = z.strictObject({
    id: z.string().optional(),
    parent_id: z.string().nullable().optional(),
    name: z.string().optional(),
    slug: z.string().optional(),
    get sub_categories() {
        return z.array(CategoryResponseSchema).optional();
    },
});

/**
 * Schema for a product image nested in a product (components/schemas/ImageResponse).
 */
export const ImageResponseSchema = z.strictObject({
    by_name: z.string().optional(),
    by_url: z.string().optional(),
    source_name: z.string().optional(),
    source_url: z.string().optional(),
    file_name: z.string().optional(),
    title: z.string().optional(),
    id: z.string().optional(),
});

/**
 * Schema for a single product (components/schemas/ProductResponse).
 */
export const ProductResponseSchema = z.strictObject({
    id: z.string().optional(),
    name: z.string().optional(),
    description: z.string().optional(),
    price: z.number().optional(),
    is_location_offer: z.boolean().optional(),
    is_rental: z.boolean().optional(),
    in_stock: z.boolean().optional(),
    co2_rating: z.string().optional(),
    is_eco_friendly: z.boolean().optional(),
    brand: BrandResponseSchema.optional(),
    category: CategoryResponseSchema.optional(),
    product_image: ImageResponseSchema.optional(),
});

/**
 * Schema for the GET /products response (PaginatedProductResponse).
 */
export const PaginatedProductResponseSchema = z.strictObject({
    current_page: z.int().optional(),
    data: z.array(ProductResponseSchema).optional(),
    from: z.int().optional(),
    last_page: z.int().optional(),
    per_page: z.int().optional(),
    to: z.int().optional(),
    total: z.int().optional(),
});

/**
 * Schema for the POST/PUT/PATCH /products request body (components/schemas/ProductRequest).
 */
export const ProductRequestSchema = z.strictObject({
    name: z.string().optional(),
    description: z.string().optional(),
    price: z.number().optional(),
    category_id: z.string().optional(),
    brand_id: z.string().optional(),
    product_image_id: z.string().optional(),
    is_location_offer: z.boolean().optional(),
    is_rental: z.boolean().optional(),
    co2_rating: z.string().optional(),
});

/**
 * Schema for the PUT/PATCH /products/{productId} 200 response
 * (components/responses/UpdateResponse).
 */
export const UpdateResponseSchema = z.strictObject({
    success: z.boolean().optional(),
});

// Type exports
export type CategoryResponse = zOutput<typeof CategoryResponseSchema>;
export type ImageResponse = zOutput<typeof ImageResponseSchema>;
export type ProductResponse = zOutput<typeof ProductResponseSchema>;
export type PaginatedProductResponse = zOutput<
    typeof PaginatedProductResponseSchema
>;
export type ProductRequest = zOutput<typeof ProductRequestSchema>;
export type UpdateResponse = zOutput<typeof UpdateResponseSchema>;
