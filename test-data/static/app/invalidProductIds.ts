/**
 * Product id values for the /products/{productId} path-parameter tests.
 * Ids are ULIDs (docs/openAPI.json example 01JFG8Q5XKZJY4BEYQ87PC2Q1Y).
 */

/** A well-formed ULID that no product carries. */
export const NON_EXISTENT_PRODUCT_ID = '01JFG8Q5XKZJY4BEYQ87PC0000' as const;

/** Malformed product ids; every one must answer 404. */
export const INVALID_PRODUCT_IDS = [
    { description: 'numeric string', value: '99999' },
    { description: 'boolean-like string', value: 'true' },
    { description: 'special characters', value: '<script>' },
    { description: 'SQL injection attempt', value: '1 OR 1=1' },
] as const;
