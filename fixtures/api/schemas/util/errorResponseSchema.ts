import { z } from 'zod/v4';
import type { output as zOutput } from 'zod/v4';

/*
 * Error-response schemas for the demo API (practicesoftwaretesting.com).
 *
 * FIXME: the OpenAPI spec documents these status codes but not their body
 * schemas, so the shapes below are captured from live responses per the
 * "Explore Before Generate" fallback (missing docs flagged upstream).
 * Re-verify whenever the spec adds error schemas.
 */

/**
 * Schema for 401 Unauthorized responses.
 * Live examples: {"error": "Unauthorized"}, {"error": "Invalid login request"}
 * from POST /users/login; {"message": "Unauthorized"} from every
 * token-protected route (GET /messages, GET /favorites).
 */
export const UnauthorizedResponseSchema = z.union([
    z.strictObject({ error: z.string() }),
    z.strictObject({ message: z.string() }),
]);

/**
 * Schema for 403 Forbidden responses.
 * FIXME: shape not yet observed live — Laravel convention, unverified.
 */
export const ForbiddenResponseSchema = z.strictObject({
    message: z.string(),
});

/**
 * Schema for 404 Not Found responses.
 * Live example: {"message": "Requested item not found"}.
 */
export const NotFoundResponseSchema = z.strictObject({
    message: z.string(),
});

/**
 * Schema for 405 Method Not Allowed responses.
 * Documented in docs/openAPI.json as components/responses/MethodNotAllowedResponse:
 * {"message": "Method is not allowed for the requested route"}.
 */
export const MethodNotAllowedResponseSchema = z.strictObject({
    message: z.string(),
});

/**
 * Schema for 409 Conflict responses.
 * Documented as components/responses/ConflictResponse with no body; live
 * example from DELETE /products/{productId} of a product held in a cart:
 * {"success": false, "message": "Seems like this product is used elsewhere."}.
 */
export const ConflictResponseSchema = z.strictObject({
    success: z.boolean(),
    message: z.string(),
});

/**
 * Schema for 422 Unprocessable Entity (validation) responses.
 * Live shape: a map of field name -> array of validation messages.
 */
export const UnprocessableEntityResponseSchema = z.record(
    z.string(),
    z.array(z.string())
);

// Type exports
export type UnauthorizedResponse = zOutput<typeof UnauthorizedResponseSchema>;
export type ForbiddenResponse = zOutput<typeof ForbiddenResponseSchema>;
export type NotFoundResponse = zOutput<typeof NotFoundResponseSchema>;
export type MethodNotAllowedResponse = zOutput<
    typeof MethodNotAllowedResponseSchema
>;
export type ConflictResponse = zOutput<typeof ConflictResponseSchema>;
export type UnprocessableEntityResponse = zOutput<
    typeof UnprocessableEntityResponseSchema
>;
