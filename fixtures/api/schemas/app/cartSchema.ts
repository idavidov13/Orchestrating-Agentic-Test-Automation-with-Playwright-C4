import { z } from 'zod/v4';
import type { output as zOutput } from 'zod/v4';

/*
 * Source: docs/openAPI.json, POST /carts (operationId createCart, inline
 * CartCreatedResponse) and POST /carts/{id} (operationId addItem, inline
 * CartItemAddedResponse). The contract lists no required properties.
 */

/**
 * Schema for the POST /carts 201 response.
 */
export const CartCreatedResponseSchema = z.strictObject({
    id: z.string().optional(),
});

/**
 * Schema for the POST /carts/{id} 200 response.
 */
export const CartItemAddedResponseSchema = z.strictObject({
    result: z.string().optional(),
});

// Type exports
export type CartCreatedResponse = zOutput<typeof CartCreatedResponseSchema>;
export type CartItemAddedResponse = zOutput<typeof CartItemAddedResponseSchema>;
