import {
    ApiEndpoints,
    ProductPagination,
    ProductPriceRange,
    ProductQuery,
} from '../../../enums/app/app';
import {
    ApiRequestFn,
    ApiRequestResponse,
} from '../../../fixtures/api/api-types';
import {
    CartCreatedResponse,
    CartCreatedResponseSchema,
    CartItemAddedResponse,
    CartItemAddedResponseSchema,
} from '../../../fixtures/api/schemas/app/cartSchema';
import {
    PaginatedProductResponse,
    PaginatedProductResponseSchema,
    ProductResponse,
    ProductResponseSchema,
    UpdateResponse,
    UpdateResponseSchema,
} from '../../../fixtures/api/schemas/app/productSchema';
import {
    ConflictResponse,
    ConflictResponseSchema,
    ForbiddenResponse,
    ForbiddenResponseSchema,
    MethodNotAllowedResponse,
    MethodNotAllowedResponseSchema,
    NotFoundResponse,
    NotFoundResponseSchema,
    UnauthorizedResponse,
    UnauthorizedResponseSchema,
    UnprocessableEntityResponse,
    UnprocessableEntityResponseSchema,
} from '../../../fixtures/api/schemas/util/errorResponseSchema';
import { expect, test } from '../../../fixtures/pom/test-options';
import {
    generateProduct,
    ProductReferences,
} from '../../../test-data/factories/app/product.factory';
import {
    INVALID_PRODUCT_IDS,
    NON_EXISTENT_PRODUCT_ID,
} from '../../../test-data/static/app/invalidProductIds';
import {
    INVALID_BOOLEAN_VALUES,
    INVALID_NUMBER_VALUES,
    INVALID_STRING_VALUES,
} from '../../../test-data/static/util/invalid-values';

/*
 * Contract: docs/openAPI.json, /products and /products/{productId}
 * (operationIds getProducts, storeProduct, getProduct, updateProduct,
 * patchProduct, deleteProduct). Only DELETE is secured (admin role).
 */

let references: ProductReferences;

// OBSERVED: the contract marks no ProductRequest field as required; this list is the live 422 for POST {}, captured 2026-12-14
const REQUIRED_FIELDS = [
    'name',
    'price',
    'category_id',
    'brand_id',
    'product_image_id',
    'is_location_offer',
    'is_rental',
] as const;

const withoutUndefined = <T>(values: readonly T[]): T[] =>
    values.filter((value) => value !== undefined);

/** Per-field invalid-type values; optional fields drop `undefined`. */
const INVALID_FIELD_VALUES = [
    { field: 'name', values: INVALID_STRING_VALUES },
    { field: 'description', values: withoutUndefined(INVALID_STRING_VALUES) },
    { field: 'price', values: INVALID_NUMBER_VALUES },
    { field: 'category_id', values: INVALID_STRING_VALUES },
    { field: 'brand_id', values: INVALID_STRING_VALUES },
    { field: 'product_image_id', values: INVALID_STRING_VALUES },
    { field: 'is_location_offer', values: INVALID_BOOLEAN_VALUES },
    { field: 'is_rental', values: INVALID_BOOLEAN_VALUES },
    { field: 'co2_rating', values: withoutUndefined(INVALID_STRING_VALUES) },
] as const;

type InvalidField = (typeof INVALID_FIELD_VALUES)[number]['field'];
type FieldCase = { field: InvalidField; value: unknown };

/** One `{ field, value }` case per invalid value; a partial update drops `undefined`. */
const fieldCases = (dropUndefined: boolean): FieldCase[] =>
    INVALID_FIELD_VALUES.flatMap(({ field, values }) =>
        (dropUndefined ? withoutUndefined<unknown>(values) : [...values]).map(
            (value) => ({ field, value })
        )
    );

/** Splits cases into the ones the API rejects and known contract mismatches. */
const partitionCases = (
    cases: FieldCase[],
    mismatches: Readonly<Record<string, number>>
): {
    rejected: FieldCase[];
    mismatched: (FieldCase & { observed: number })[];
} => {
    const key = ({ field, value }: FieldCase): string =>
        `${field}=${JSON.stringify(value)}`;
    return {
        rejected: cases.filter((c) => !(key(c) in mismatches)),
        mismatched: cases
            .filter((c) => key(c) in mismatches)
            .map((c) => ({ ...c, observed: mismatches[key(c)] ?? 0 })),
    };
};

/*
 * Live answers that disagree with the documented 422, captured 2026-12-14,
 * keyed `field=JSON.stringify(value)`. Each case runs as a test.skip + FIXME.
 */
const POST_TYPE_MISMATCHES: Readonly<Record<string, number>> = {
    'price="123"': 201,
    'category_id=123': 500,
    'category_id=true': 500,
    'brand_id=123': 500,
    'brand_id=true': 500,
    'is_location_offer=1': 201,
    'is_location_offer=0': 201,
    'is_rental=1': 201,
    'is_rental=0': 201,
    'co2_rating=123': 500,
    'co2_rating=true': 201,
    'co2_rating=null': 201,
};

const PUT_TYPE_MISMATCHES: Readonly<Record<string, number>> = {
    'name=undefined': 200,
    'price="string"': 500,
    'price="123"': 200,
    'price=true': 200,
    'price=null': 500,
    'price=undefined': 200,
    'category_id=123': 500,
    'category_id=true': 500,
    'category_id=null': 500,
    'category_id=undefined': 200,
    'brand_id=123': 500,
    'brand_id=true': 500,
    'brand_id=null': 500,
    'brand_id=undefined': 200,
    'product_image_id=123': 500,
    'product_image_id=true': 500,
    'product_image_id=null': 200,
    'product_image_id=undefined': 200,
    'is_location_offer=1': 200,
    'is_location_offer=0': 200,
    'is_location_offer=undefined': 200,
    'is_rental=1': 200,
    'is_rental=0': 200,
    'is_rental=undefined': 200,
    'co2_rating=123': 500,
    'co2_rating=true': 200,
    'co2_rating=null': 200,
};

const PATCH_TYPE_MISMATCHES: Readonly<Record<string, number>> = {
    'price="123"': 200,
    'category_id=123': 500,
    'category_id=true': 500,
    'category_id=null': 500,
    'brand_id=123': 500,
    'brand_id=true': 500,
    'brand_id=null': 500,
    'is_location_offer=1': 200,
    'is_location_offer=0': 200,
    'is_rental=1': 200,
    'is_rental=0': 200,
    'co2_rating=123': 200,
    'co2_rating=true': 200,
    'co2_rating=null': 200,
};

/**
 * Builds a test body that sends an invalid product body and expects the
 * documented 422. A product the API creates anyway goes to `onCreated`.
 */
/**
 * Sends an invalid product body for a 422 test. A product the API creates
 * anyway goes to `onCreated`, so the block's cleanup removes it.
 */
const sendInvalidBody = async (
    apiRequest: ApiRequestFn,
    {
        method,
        url,
        body,
        onCreated,
    }: {
        method: 'POST' | 'PUT' | 'PATCH';
        url: () => string;
        body: () => Record<string, unknown>;
        onCreated?: (productId: string | undefined) => void;
    }
): Promise<ApiRequestResponse<UnprocessableEntityResponse>> => {
    const response =
        await test.step(`When ${method} is called with an invalid body`, async () =>
            apiRequest<UnprocessableEntityResponse>({
                method,
                url: url(),
                baseUrl: process.env.API_URL,
                body: body(),
            }));

    const created = ProductResponseSchema.safeParse(response.body);
    if (onCreated && created.success) onCreated(created.data.id);
    return response;
};

const productUrl = (productId: string): string =>
    `${ApiEndpoints.PRODUCTS}/${encodeURIComponent(productId)}`;

/** Setup only: the POST /products status is asserted (and FIXME-skipped) in its own test. */
const createProduct = async (apiRequest: ApiRequestFn): Promise<string> => {
    const { body } = await apiRequest<ProductResponse>({
        method: 'POST',
        url: ApiEndpoints.PRODUCTS,
        baseUrl: process.env.API_URL,
        body: generateProduct(references),
    });

    expect(ProductResponseSchema.parse(body)).toBeTruthy();
    expect(body.id).toEqual(expect.any(String));
    return body.id ?? '';
};

const deleteProduct = async (
    apiRequest: ApiRequestFn,
    productId: string
): Promise<void> => {
    const { status } = await apiRequest({
        method: 'DELETE',
        url: productUrl(productId),
        baseUrl: process.env.API_URL,
        headers: process.env.ADMIN_ACCESS_TOKEN,
    });

    // 404: the test under cleanup already deleted it
    expect([204, 404]).toContain(status);
};

test.describe('Products API', () => {
    test.beforeAll(async ({ apiRequest }) => {
        const { status, body } = await apiRequest<PaginatedProductResponse>({
            method: 'GET',
            url: ApiEndpoints.PRODUCTS,
            baseUrl: process.env.API_URL,
        });

        expect(status).toBe(200);
        expect(PaginatedProductResponseSchema.parse(body)).toBeTruthy();

        const seeded = body.data?.[0];
        references = {
            category_id: seeded?.category?.id ?? '',
            brand_id: seeded?.brand?.id ?? '',
            product_image_id: seeded?.product_image?.id ?? '',
        };
    });

    test.describe('GET /products', () => {
        // SCOPE: QUERY /products (operationId queryProducts): cut by Ivan Davidov

        test(
            'should return 200 and a paginated product list',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When GET /products is called', async () =>
                        apiRequest<PaginatedProductResponse>({
                            method: 'GET',
                            url: ApiEndpoints.PRODUCTS,
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then the response is 200 and a non-empty page', async () => {
                    expect(status).toBe(200);
                    expect(
                        PaginatedProductResponseSchema.parse(body)
                    ).toBeTruthy();
                    expect(body.current_page).toBe(1);
                    expect(body.data?.length).toBeGreaterThan(0);
                });
            }
        );

        test(
            'should return only products of the requested brand',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When GET /products is filtered by_brand', async () =>
                        apiRequest<PaginatedProductResponse>({
                            method: 'GET',
                            url: `${ApiEndpoints.PRODUCTS}?by_brand=${references.brand_id}`,
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then every product belongs to that brand', async () => {
                    expect(status).toBe(200);
                    expect(
                        PaginatedProductResponseSchema.parse(body)
                    ).toBeTruthy();
                    expect(body.data?.length).toBeGreaterThan(0);
                    for (const product of body.data ?? []) {
                        expect(product.brand?.id).toBe(references.brand_id);
                    }
                });
            }
        );

        test(
            'should return only products of the requested category',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When GET /products is filtered by_category', async () =>
                        apiRequest<PaginatedProductResponse>({
                            method: 'GET',
                            url: `${ApiEndpoints.PRODUCTS}?by_category=${references.category_id}`,
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then every product belongs to that category', async () => {
                    expect(status).toBe(200);
                    expect(
                        PaginatedProductResponseSchema.parse(body)
                    ).toBeTruthy();
                    expect(body.data?.length).toBeGreaterThan(0);
                    for (const product of body.data ?? []) {
                        expect(product.category?.id).toBe(
                            references.category_id
                        );
                    }
                });
            }
        );

        test(
            'should return only rental products when is_rental is true',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When GET /products is filtered by is_rental', async () =>
                        apiRequest<PaginatedProductResponse>({
                            method: 'GET',
                            url: `${ApiEndpoints.PRODUCTS}?is_rental=${ProductQuery.RENTAL}`,
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then every product is a rental', async () => {
                    expect(status).toBe(200);
                    expect(
                        PaginatedProductResponseSchema.parse(body)
                    ).toBeTruthy();
                    expect(body.data?.length).toBeGreaterThan(0);
                    for (const product of body.data ?? []) {
                        expect(product.is_rental).toBe(true);
                    }
                });
            }
        );

        test(
            'should return only products inside the price range',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When GET /products is filtered with between=price', async () =>
                        apiRequest<PaginatedProductResponse>({
                            method: 'GET',
                            url: `${ApiEndpoints.PRODUCTS}?between=price,${ProductPriceRange.MIN},${ProductPriceRange.MAX}`,
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then every price is inside the range', async () => {
                    expect(status).toBe(200);
                    expect(
                        PaginatedProductResponseSchema.parse(body)
                    ).toBeTruthy();
                    expect(body.data?.length).toBeGreaterThan(0);
                    for (const product of body.data ?? []) {
                        expect(product.price).toBeGreaterThanOrEqual(
                            ProductPriceRange.MIN
                        );
                        expect(product.price).toBeLessThanOrEqual(
                            ProductPriceRange.MAX
                        );
                    }
                });
            }
        );

        const sortCases = [
            { sort: ProductQuery.SORT_PRICE_ASC, direction: 1 },
            { sort: ProductQuery.SORT_PRICE_DESC, direction: -1 },
        ] as const;

        for (const { sort, direction } of sortCases) {
            test(
                `should sort products by ${sort}`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } =
                        await test.step(`When GET /products is sorted by ${sort}`, async () =>
                            apiRequest<PaginatedProductResponse>({
                                method: 'GET',
                                url: `${ApiEndpoints.PRODUCTS}?sort=${sort}`,
                                baseUrl: process.env.API_URL,
                            }));

                    await test.step('Then the prices are in that order', async () => {
                        expect(status).toBe(200);
                        expect(
                            PaginatedProductResponseSchema.parse(body)
                        ).toBeTruthy();
                        const prices = (body.data ?? []).map(
                            (product) => product.price ?? 0
                        );
                        const expected = [...prices].sort(
                            (a, b) => (a - b) * direction
                        );
                        expect(prices).toEqual(expected);
                    });
                }
            );
        }

        const nameSortCases = [
            { sort: ProductQuery.SORT_NAME_ASC, direction: 1 },
            { sort: ProductQuery.SORT_NAME_DESC, direction: -1 },
        ] as const;

        for (const { sort, direction } of nameSortCases) {
            test(
                `should sort products by ${sort}`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } =
                        await test.step(`When GET /products is sorted by ${sort}`, async () =>
                            apiRequest<PaginatedProductResponse>({
                                method: 'GET',
                                url: `${ApiEndpoints.PRODUCTS}?sort=${sort}`,
                                baseUrl: process.env.API_URL,
                            }));

                    await test.step('Then the names are in that order', async () => {
                        expect(status).toBe(200);
                        expect(
                            PaginatedProductResponseSchema.parse(body)
                        ).toBeTruthy();
                        const names = (body.data ?? []).map(
                            (product) => product.name ?? ''
                        );
                        const expected = [...names].sort(
                            (a, b) =>
                                a.localeCompare(b, undefined, {
                                    sensitivity: 'base',
                                }) * direction
                        );
                        expect(names).toEqual(expected);
                    });
                }
            );
        }

        test(
            'should return the requested page',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When GET /products is called with page=2', async () =>
                        apiRequest<PaginatedProductResponse>({
                            method: 'GET',
                            url: `${ApiEndpoints.PRODUCTS}?page=${ProductPagination.SECOND_PAGE}`,
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then current_page is 2', async () => {
                    expect(status).toBe(200);
                    expect(
                        PaginatedProductResponseSchema.parse(body)
                    ).toBeTruthy();
                    expect(body.current_page).toBe(
                        ProductPagination.SECOND_PAGE
                    );
                });
            }
        );

        const ignoredQueryValues = [
            { description: 'non-numeric page', query: 'page=abc' },
            { description: 'negative page', query: 'page=-1' },
            {
                description: 'non-numeric price range',
                query: 'between=price,abc',
            },
        ] as const;

        for (const { description, query } of ignoredQueryValues) {
            // OBSERVED: the contract documents no error for invalid query values; the API ignores them with 200, captured 2026-12-14
            test(
                `should return 200 for ${description}`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } =
                        await test.step(`When GET /products?${query} is called`, async () =>
                            apiRequest<PaginatedProductResponse>({
                                method: 'GET',
                                url: `${ApiEndpoints.PRODUCTS}?${query}`,
                                baseUrl: process.env.API_URL,
                            }));

                    await test.step('Then the response is 200 and a valid page', async () => {
                        expect(status).toBe(200);
                        expect(
                            PaginatedProductResponseSchema.parse(body)
                        ).toBeTruthy();
                    });
                }
            );
        }

        // FIXME: https://test.atlassian.net/browse/T-0001 invalid sort column answers 500; the contract documents no error code for it
        test.skip(
            'should reject an unknown sort column with 422',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When GET /products is sorted by an unknown column', async () =>
                        apiRequest<UnprocessableEntityResponse>({
                            method: 'GET',
                            url: `${ApiEndpoints.PRODUCTS}?sort=unknown,asc`,
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then the response is 422', async () => {
                    expect(status).toBe(422);
                    expect(
                        UnprocessableEntityResponseSchema.parse(body)
                    ).toBeTruthy();
                });
            }
        );

        // FIXME: https://test.atlassian.net/browse/T-0001 spec 404 (ItemNotFoundResponse), no trigger found: an unknown by_brand answers 200
        test.skip(
            'should return 404 for an unknown brand filter',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When GET /products is filtered by an unknown brand', async () =>
                        apiRequest<NotFoundResponse>({
                            method: 'GET',
                            url: `${ApiEndpoints.PRODUCTS}?by_brand=${NON_EXISTENT_PRODUCT_ID}`,
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then the response is 404', async () => {
                    expect(status).toBe(404);
                    expect(NotFoundResponseSchema.parse(body)).toBeTruthy();
                });
            }
        );

        const unsupportedMethods = ['PUT', 'PATCH', 'DELETE'] as const;

        for (const method of unsupportedMethods) {
            test(
                `should return 405 for ${method} /products`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } =
                        await test.step(`When ${method} /products is called`, async () =>
                            apiRequest<MethodNotAllowedResponse>({
                                method,
                                url: ApiEndpoints.PRODUCTS,
                                baseUrl: process.env.API_URL,
                                headers: process.env.ADMIN_ACCESS_TOKEN,
                            }));

                    await test.step('Then the response is 405', async () => {
                        expect(status).toBe(405);
                        expect(
                            MethodNotAllowedResponseSchema.parse(body)
                        ).toBeTruthy();
                    });
                }
            );
        }
    });

    test.describe('POST /products', () => {
        const createdProductIds: string[] = [];
        const trackCreated = (productId: string | undefined): void => {
            if (productId) createdProductIds.push(productId);
        };

        // Also removes products the API wrongly creates for an invalid body
        test.afterEach(async ({ apiRequest }) => {
            for (const productId of createdProductIds.splice(0)) {
                await deleteProduct(apiRequest, productId);
            }
        });

        // FIXME: https://test.atlassian.net/browse/T-0001 spec 200, API 201
        test.skip(
            'should return 200 and the created product',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const payload = generateProduct(references);

                const { status, body } =
                    await test.step('When POST /products is called with a valid product', async () =>
                        apiRequest<ProductResponse>({
                            method: 'POST',
                            url: ApiEndpoints.PRODUCTS,
                            baseUrl: process.env.API_URL,
                            body: payload,
                        }));

                trackCreated(body.id);

                await test.step('Then the response is 200 and echoes the product', async () => {
                    expect(status).toBe(200);
                    expect(ProductResponseSchema.parse(body)).toBeTruthy();
                    expect(body.id).toEqual(expect.any(String));
                    expect(body.name).toBe(payload.name);
                    expect(body.description).toBe(payload.description);
                    expect(body.price).toBe(payload.price);
                    expect(body.is_location_offer).toBe(
                        payload.is_location_offer
                    );
                    expect(body.is_rental).toBe(payload.is_rental);
                    expect(body.co2_rating).toBe(payload.co2_rating);
                    expect(body.brand?.id).toBe(references.brand_id);
                    expect(body.category?.id).toBe(references.category_id);
                    expect(body.product_image?.id).toBe(
                        references.product_image_id
                    );
                });
            }
        );

        // FIXME: https://test.atlassian.net/browse/T-0001 GET /products/{productId} returns an undocumented `specs` field
        test.skip(
            'should create a product and read it back',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const payload = generateProduct(references);

                await test.step('Create product via POST /products', async () => {
                    const { status, body } = await apiRequest<ProductResponse>({
                        method: 'POST',
                        url: ApiEndpoints.PRODUCTS,
                        baseUrl: process.env.API_URL,
                        body: payload,
                    });

                    expect(status).toBe(200);
                    expect(ProductResponseSchema.parse(body)).toBeTruthy();
                    trackCreated(body.id);
                });

                await test.step('Read product via GET /products/:id', async () => {
                    const { status, body } = await apiRequest<ProductResponse>({
                        method: 'GET',
                        url: productUrl(createdProductIds[0] ?? ''),
                        baseUrl: process.env.API_URL,
                    });

                    expect(status).toBe(200);
                    expect(ProductResponseSchema.parse(body)).toBeTruthy();
                    expect(body.name).toBe(payload.name);
                    expect(body.price).toBe(payload.price);
                });
            }
        );

        // FIXME: https://test.atlassian.net/browse/T-0001 spec 404 (ItemNotFoundResponse), no trigger found: an unknown brand_id is a validation error
        test.skip(
            'should return 404 for an unknown brand_id',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When POST /products references an unknown brand', async () =>
                        apiRequest<NotFoundResponse>({
                            method: 'POST',
                            url: ApiEndpoints.PRODUCTS,
                            baseUrl: process.env.API_URL,
                            body: generateProduct(references, {
                                brand_id: NON_EXISTENT_PRODUCT_ID,
                            }),
                        }));

                await test.step('Then the response is 404', async () => {
                    expect(status).toBe(404);
                    expect(NotFoundResponseSchema.parse(body)).toBeTruthy();
                });
            }
        );

        test(
            'should return 422 for an empty body',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } = await sendInvalidBody(apiRequest, {
                    method: 'POST',
                    url: () => ApiEndpoints.PRODUCTS,
                    body: () => ({}),
                    onCreated: trackCreated,
                });

                await test.step('Then the response is 422 with field errors', async () => {
                    expect(status).toBe(422);
                    expect(
                        UnprocessableEntityResponseSchema.parse(body)
                    ).toBeTruthy();
                });
            }
        );

        for (const field of REQUIRED_FIELDS) {
            test(
                `should return 422 when ${field} is missing`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } = await sendInvalidBody(apiRequest, {
                        method: 'POST',
                        url: () => ApiEndpoints.PRODUCTS,
                        body: () => {
                            const { [field]: _, ...payloadWithoutField } =
                                generateProduct(references);
                            return payloadWithoutField;
                        },

                        onCreated: trackCreated,
                    });

                    await test.step('Then the response is 422 with field errors', async () => {
                        expect(status).toBe(422);
                        expect(
                            UnprocessableEntityResponseSchema.parse(body)
                        ).toBeTruthy();
                        expect(body).toHaveProperty(field);
                    });
                }
            );
        }

        const postTypeCases = partitionCases(
            fieldCases(false),
            POST_TYPE_MISMATCHES
        );

        for (const { field, value } of postTypeCases.rejected) {
            test(
                `should return 422 when ${field} is ${JSON.stringify(value)}`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } = await sendInvalidBody(apiRequest, {
                        method: 'POST',
                        url: () => ApiEndpoints.PRODUCTS,
                        body: () => ({
                            ...generateProduct(references),
                            [field]: value,
                        }),
                        onCreated: trackCreated,
                    });

                    await test.step('Then the response is 422 with field errors', async () => {
                        expect(status).toBe(422);
                        expect(
                            UnprocessableEntityResponseSchema.parse(body)
                        ).toBeTruthy();
                    });
                }
            );
        }

        for (const { field, value, observed } of postTypeCases.mismatched) {
            // FIXME: https://test.atlassian.net/browse/T-0001 spec 422, API answers the POST_TYPE_MISMATCHES status (201 or 500)
            test.skip(
                `should return 422 when ${field} is ${JSON.stringify(value)} (API ${observed})`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } = await sendInvalidBody(apiRequest, {
                        method: 'POST',
                        url: () => ApiEndpoints.PRODUCTS,
                        body: () => ({
                            ...generateProduct(references),
                            [field]: value,
                        }),
                        onCreated: trackCreated,
                    });

                    await test.step('Then the response is 422 with field errors', async () => {
                        expect(status).toBe(422);
                        expect(
                            UnprocessableEntityResponseSchema.parse(body)
                        ).toBeTruthy();
                    });
                }
            );
        }
    });

    test.describe('GET /products/{productId}', () => {
        let productId: string;

        test.beforeAll(async ({ apiRequest }) => {
            productId = await createProduct(apiRequest);
        });

        test.afterAll(async ({ apiRequest }) => {
            await deleteProduct(apiRequest, productId);
        });

        // FIXME: https://test.atlassian.net/browse/T-0001 GET /products/{productId} returns an undocumented `specs` field
        test.skip(
            'should return 200 and the product',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When GET /products/{productId} is called', async () =>
                        apiRequest<ProductResponse>({
                            method: 'GET',
                            url: productUrl(productId),
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then the response is 200 and the product', async () => {
                    expect(status).toBe(200);
                    expect(ProductResponseSchema.parse(body)).toBeTruthy();
                    expect(body.id).toBe(productId);
                });
            }
        );

        test(
            'should return 404 for an unknown productId',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When GET /products/{productId} is called with an unknown id', async () =>
                        apiRequest<NotFoundResponse>({
                            method: 'GET',
                            url: productUrl(NON_EXISTENT_PRODUCT_ID),
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then the response is 404', async () => {
                    expect(status).toBe(404);
                    expect(NotFoundResponseSchema.parse(body)).toBeTruthy();
                });
            }
        );

        for (const { description, value } of INVALID_PRODUCT_IDS) {
            test(
                `should return 404 for invalid productId - ${description}`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } =
                        await test.step('When GET /products/{productId} is called with a malformed id', async () =>
                            apiRequest<NotFoundResponse>({
                                method: 'GET',
                                url: productUrl(value),
                                baseUrl: process.env.API_URL,
                            }));

                    await test.step('Then the response is 404', async () => {
                        expect(status).toBe(404);
                        expect(NotFoundResponseSchema.parse(body)).toBeTruthy();
                    });
                }
            );
        }

        test(
            'should return 405 for POST /products/{productId}',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When POST /products/{productId} is called', async () =>
                        apiRequest<MethodNotAllowedResponse>({
                            method: 'POST',
                            url: productUrl(productId),
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then the response is 405', async () => {
                    expect(status).toBe(405);
                    expect(
                        MethodNotAllowedResponseSchema.parse(body)
                    ).toBeTruthy();
                });
            }
        );
    });

    test.describe('PUT /products/{productId}', () => {
        let productId: string;

        test.beforeEach(async ({ apiRequest }) => {
            productId = await createProduct(apiRequest);
        });

        test.afterEach(async ({ apiRequest }) => {
            await deleteProduct(apiRequest, productId);
        });

        test(
            'should return 200 and success true',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When PUT /products/{productId} is called with a valid product', async () =>
                        apiRequest<UpdateResponse>({
                            method: 'PUT',
                            url: productUrl(productId),
                            baseUrl: process.env.API_URL,
                            body: generateProduct(references),
                        }));

                await test.step('Then the response is 200 and success is true', async () => {
                    expect(status).toBe(200);
                    expect(UpdateResponseSchema.parse(body)).toBeTruthy();
                    expect(body.success).toBe(true);
                });
            }
        );

        // FIXME: https://test.atlassian.net/browse/T-0001 GET /products/{productId} returns an undocumented `specs` field
        test.skip(
            'should persist the replaced product',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const payload = generateProduct(references);

                await test.step('Replace product via PUT /products/:id', async () => {
                    const { status, body } = await apiRequest<UpdateResponse>({
                        method: 'PUT',
                        url: productUrl(productId),
                        baseUrl: process.env.API_URL,
                        body: payload,
                    });

                    expect(status).toBe(200);
                    expect(UpdateResponseSchema.parse(body)).toBeTruthy();
                });

                await test.step('Read product via GET /products/:id', async () => {
                    const { status, body } = await apiRequest<ProductResponse>({
                        method: 'GET',
                        url: productUrl(productId),
                        baseUrl: process.env.API_URL,
                    });

                    expect(status).toBe(200);
                    expect(ProductResponseSchema.parse(body)).toBeTruthy();
                    expect(body.name).toBe(payload.name);
                    expect(body.price).toBe(payload.price);
                });
            }
        );

        test(
            'should return 404 for an unknown productId',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When PUT /products/{productId} is called with an unknown id', async () =>
                        apiRequest<NotFoundResponse>({
                            method: 'PUT',
                            url: productUrl(NON_EXISTENT_PRODUCT_ID),
                            baseUrl: process.env.API_URL,
                            body: generateProduct(references),
                        }));

                await test.step('Then the response is 404', async () => {
                    expect(status).toBe(404);
                    expect(NotFoundResponseSchema.parse(body)).toBeTruthy();
                });
            }
        );

        for (const { description, value } of INVALID_PRODUCT_IDS) {
            test(
                `should return 404 for invalid productId - ${description}`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } =
                        await test.step('When PUT /products/{productId} is called with a malformed id', async () =>
                            apiRequest<NotFoundResponse>({
                                method: 'PUT',
                                url: productUrl(value),
                                baseUrl: process.env.API_URL,
                                body: generateProduct(references),
                            }));

                    await test.step('Then the response is 404', async () => {
                        expect(status).toBe(404);
                        expect(NotFoundResponseSchema.parse(body)).toBeTruthy();
                    });
                }
            );
        }

        // FIXME: https://test.atlassian.net/browse/T-0001 spec 422, API 200: PUT accepts an empty body
        test.skip(
            'should return 422 for an empty body',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } = await sendInvalidBody(apiRequest, {
                    method: 'PUT',
                    url: () => productUrl(productId),
                    body: () => ({}),
                });

                await test.step('Then the response is 422 with field errors', async () => {
                    expect(status).toBe(422);
                    expect(
                        UnprocessableEntityResponseSchema.parse(body)
                    ).toBeTruthy();
                });
            }
        );

        for (const field of REQUIRED_FIELDS) {
            // FIXME: https://test.atlassian.net/browse/T-0001 spec 422, API 200: PUT accepts a body without any required field
            test.skip(
                `should return 422 when ${field} is missing`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } = await sendInvalidBody(apiRequest, {
                        method: 'PUT',
                        url: () => productUrl(productId),
                        body: () => {
                            const { [field]: _, ...payloadWithoutField } =
                                generateProduct(references);
                            return payloadWithoutField;
                        },
                    });

                    await test.step('Then the response is 422 with field errors', async () => {
                        expect(status).toBe(422);
                        expect(
                            UnprocessableEntityResponseSchema.parse(body)
                        ).toBeTruthy();
                        expect(body).toHaveProperty(field);
                    });
                }
            );
        }

        const putTypeCases = partitionCases(
            fieldCases(false),
            PUT_TYPE_MISMATCHES
        );

        for (const { field, value } of putTypeCases.rejected) {
            test(
                `should return 422 when ${field} is ${JSON.stringify(value)}`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } = await sendInvalidBody(apiRequest, {
                        method: 'PUT',
                        url: () => productUrl(productId),
                        body: () => ({
                            ...generateProduct(references),
                            [field]: value,
                        }),
                    });

                    await test.step('Then the response is 422 with field errors', async () => {
                        expect(status).toBe(422);
                        expect(
                            UnprocessableEntityResponseSchema.parse(body)
                        ).toBeTruthy();
                    });
                }
            );
        }

        for (const { field, value, observed } of putTypeCases.mismatched) {
            // FIXME: https://test.atlassian.net/browse/T-0001 spec 422, API answers the PUT_TYPE_MISMATCHES status (200 or 500)
            test.skip(
                `should return 422 when ${field} is ${JSON.stringify(value)} (API ${observed})`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } = await sendInvalidBody(apiRequest, {
                        method: 'PUT',
                        url: () => productUrl(productId),
                        body: () => ({
                            ...generateProduct(references),
                            [field]: value,
                        }),
                    });

                    await test.step('Then the response is 422 with field errors', async () => {
                        expect(status).toBe(422);
                        expect(
                            UnprocessableEntityResponseSchema.parse(body)
                        ).toBeTruthy();
                    });
                }
            );
        }
    });

    test.describe('PATCH /products/{productId}', () => {
        let productId: string;

        test.beforeEach(async ({ apiRequest }) => {
            productId = await createProduct(apiRequest);
        });

        test.afterEach(async ({ apiRequest }) => {
            await deleteProduct(apiRequest, productId);
        });

        const patchableFields = [
            'name',
            'description',
            'price',
            'is_location_offer',
            'co2_rating',
        ] as const;

        for (const field of patchableFields) {
            test(
                `should return 200 and success true when patching ${field}`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const patch = {
                        [field]: generateProduct(references)[field],
                    };

                    const { status, body } =
                        await test.step(`When PATCH /products/{productId} sends only ${field}`, async () =>
                            apiRequest<UpdateResponse>({
                                method: 'PATCH',
                                url: productUrl(productId),
                                baseUrl: process.env.API_URL,
                                body: patch,
                            }));

                    await test.step('Then the response is 200 and success is true', async () => {
                        expect(status).toBe(200);
                        expect(UpdateResponseSchema.parse(body)).toBeTruthy();
                        expect(body.success).toBe(true);
                    });
                }
            );
        }

        // FIXME: https://test.atlassian.net/browse/T-0001 GET /products/{productId} returns an undocumented `specs` field
        test.skip(
            'should persist the patched field',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { name } = generateProduct(references);

                await test.step('Patch product via PATCH /products/:id', async () => {
                    const { status, body } = await apiRequest<UpdateResponse>({
                        method: 'PATCH',
                        url: productUrl(productId),
                        baseUrl: process.env.API_URL,
                        body: { name },
                    });

                    expect(status).toBe(200);
                    expect(UpdateResponseSchema.parse(body)).toBeTruthy();
                });

                await test.step('Read product via GET /products/:id', async () => {
                    const { status, body } = await apiRequest<ProductResponse>({
                        method: 'GET',
                        url: productUrl(productId),
                        baseUrl: process.env.API_URL,
                    });

                    expect(status).toBe(200);
                    expect(ProductResponseSchema.parse(body)).toBeTruthy();
                    expect(body.name).toBe(name);
                });
            }
        );

        test(
            'should return 404 for an unknown productId',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When PATCH /products/{productId} is called with an unknown id', async () =>
                        apiRequest<NotFoundResponse>({
                            method: 'PATCH',
                            url: productUrl(NON_EXISTENT_PRODUCT_ID),
                            baseUrl: process.env.API_URL,
                            body: { name: generateProduct(references).name },
                        }));

                await test.step('Then the response is 404', async () => {
                    expect(status).toBe(404);
                    expect(NotFoundResponseSchema.parse(body)).toBeTruthy();
                });
            }
        );

        for (const { description, value } of INVALID_PRODUCT_IDS) {
            test(
                `should return 404 for invalid productId - ${description}`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } =
                        await test.step('When PATCH /products/{productId} is called with a malformed id', async () =>
                            apiRequest<NotFoundResponse>({
                                method: 'PATCH',
                                url: productUrl(value),
                                baseUrl: process.env.API_URL,
                                body: {
                                    name: generateProduct(references).name,
                                },
                            }));

                    await test.step('Then the response is 404', async () => {
                        expect(status).toBe(404);
                        expect(NotFoundResponseSchema.parse(body)).toBeTruthy();
                    });
                }
            );
        }

        // A partial update has no required field: no omission loop, and `undefined` is a valid omission
        const patchTypeCases = partitionCases(
            fieldCases(true),
            PATCH_TYPE_MISMATCHES
        );

        for (const { field, value } of patchTypeCases.rejected) {
            test(
                `should return 422 when ${field} is ${JSON.stringify(value)}`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } = await sendInvalidBody(apiRequest, {
                        method: 'PATCH',
                        url: () => productUrl(productId),
                        body: () => ({ [field]: value }),
                    });

                    await test.step('Then the response is 422 with field errors', async () => {
                        expect(status).toBe(422);
                        expect(
                            UnprocessableEntityResponseSchema.parse(body)
                        ).toBeTruthy();
                    });
                }
            );
        }

        for (const { field, value, observed } of patchTypeCases.mismatched) {
            // FIXME: https://test.atlassian.net/browse/T-0001 spec 422, API answers the PATCH_TYPE_MISMATCHES status (200 or 500)
            test.skip(
                `should return 422 when ${field} is ${JSON.stringify(value)} (API ${observed})`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } = await sendInvalidBody(apiRequest, {
                        method: 'PATCH',
                        url: () => productUrl(productId),
                        body: () => ({ [field]: value }),
                    });

                    await test.step('Then the response is 422 with field errors', async () => {
                        expect(status).toBe(422);
                        expect(
                            UnprocessableEntityResponseSchema.parse(body)
                        ).toBeTruthy();
                    });
                }
            );
        }
    });

    test.describe('DELETE /products/{productId}', () => {
        let productId: string;

        test.beforeEach(async ({ apiRequest }) => {
            productId = await createProduct(apiRequest);
        });

        test.afterEach(async ({ apiRequest }) => {
            await deleteProduct(apiRequest, productId);
        });

        test(
            'should return 204 with an admin token and remove the product',
            { tag: '@api' },
            async ({ apiRequest }) => {
                await test.step('Delete product via DELETE /products/:id', async () => {
                    const { status, body } = await apiRequest({
                        method: 'DELETE',
                        url: productUrl(productId),
                        baseUrl: process.env.API_URL,
                        headers: process.env.ADMIN_ACCESS_TOKEN,
                    });

                    expect(status).toBe(204);
                    expect(body).toBeNull();
                });

                await test.step('Read product via GET /products/:id', async () => {
                    const { status, body } = await apiRequest<NotFoundResponse>(
                        {
                            method: 'GET',
                            url: productUrl(productId),
                            baseUrl: process.env.API_URL,
                        }
                    );

                    expect(status).toBe(404);
                    expect(NotFoundResponseSchema.parse(body)).toBeTruthy();
                });
            }
        );

        test(
            'should return 401 without a token',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When DELETE /products/{productId} is called without a token', async () =>
                        apiRequest<UnauthorizedResponse>({
                            method: 'DELETE',
                            url: productUrl(productId),
                            baseUrl: process.env.API_URL,
                        }));

                await test.step('Then the response is 401', async () => {
                    expect(status).toBe(401);
                    expect(UnauthorizedResponseSchema.parse(body)).toBeTruthy();
                });
            }
        );

        // OBSERVED: the contract documents no 403 for a non-admin token, captured 2026-12-14
        test(
            'should return 403 with a customer token',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When DELETE /products/{productId} is called with a customer token', async () =>
                        apiRequest<ForbiddenResponse>({
                            method: 'DELETE',
                            url: productUrl(productId),
                            baseUrl: process.env.API_URL,
                            headers: process.env.ACCESS_TOKEN,
                        }));

                await test.step('Then the response is 403', async () => {
                    expect(status).toBe(403);
                    expect(ForbiddenResponseSchema.parse(body)).toBeTruthy();
                });
            }
        );

        test(
            'should return 404 for an unknown productId',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When DELETE /products/{productId} is called with an unknown id', async () =>
                        apiRequest<NotFoundResponse>({
                            method: 'DELETE',
                            url: productUrl(NON_EXISTENT_PRODUCT_ID),
                            baseUrl: process.env.API_URL,
                            headers: process.env.ADMIN_ACCESS_TOKEN,
                        }));

                await test.step('Then the response is 404', async () => {
                    expect(status).toBe(404);
                    expect(NotFoundResponseSchema.parse(body)).toBeTruthy();
                });
            }
        );

        for (const { description, value } of INVALID_PRODUCT_IDS) {
            test(
                `should return 404 for invalid productId - ${description}`,
                { tag: '@api' },
                async ({ apiRequest }) => {
                    const { status, body } =
                        await test.step('When DELETE /products/{productId} is called with a malformed id', async () =>
                            apiRequest<NotFoundResponse>({
                                method: 'DELETE',
                                url: productUrl(value),
                                baseUrl: process.env.API_URL,
                                headers: process.env.ADMIN_ACCESS_TOKEN,
                            }));

                    await test.step('Then the response is 404', async () => {
                        expect(status).toBe(404);
                        expect(NotFoundResponseSchema.parse(body)).toBeTruthy();
                    });
                }
            );
        }

        // FIXME: https://test.atlassian.net/browse/T-0001 spec 422 (UnprocessableEntityResponse), no trigger found: a malformed id answers 404
        test.skip(
            'should return 422 for a malformed productId',
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step('When DELETE /products/{productId} is called with a malformed id', async () =>
                        apiRequest<UnprocessableEntityResponse>({
                            method: 'DELETE',
                            url: productUrl(INVALID_PRODUCT_IDS[0].value),
                            baseUrl: process.env.API_URL,
                            headers: process.env.ADMIN_ACCESS_TOKEN,
                        }));

                await test.step('Then the response is 422', async () => {
                    expect(status).toBe(422);
                    expect(
                        UnprocessableEntityResponseSchema.parse(body)
                    ).toBeTruthy();
                });
            }
        );
    });

    test.describe('DELETE /products/{productId} - conflict', () => {
        let productId: string;
        let cartId: string | undefined;

        test.beforeEach(async ({ apiRequest }) => {
            productId = await createProduct(apiRequest);
        });

        // The cart reference blocks the delete; removing the cart first frees the product
        test.afterEach(async ({ apiRequest }) => {
            if (cartId) {
                const { status } = await apiRequest({
                    method: 'DELETE',
                    url: `${ApiEndpoints.CARTS}/${cartId}`,
                    baseUrl: process.env.API_URL,
                });
                expect(status).toBe(204);
                cartId = undefined;
            }
            await deleteProduct(apiRequest, productId);
        });

        // OBSERVED: ConflictResponse documents no body; the live 409 body is ConflictResponseSchema, captured 2026-12-14
        test(
            'should return 409 when the product is in a cart',
            { tag: '@api' },
            async ({ apiRequest }) => {
                await test.step('Create cart via POST /carts', async () => {
                    const { status, body } =
                        await apiRequest<CartCreatedResponse>({
                            method: 'POST',
                            url: ApiEndpoints.CARTS,
                            baseUrl: process.env.API_URL,
                        });

                    expect(status).toBe(201);
                    expect(CartCreatedResponseSchema.parse(body)).toBeTruthy();
                    cartId = body.id;
                });

                await test.step('Add product via POST /carts/:id', async () => {
                    const { status, body } =
                        await apiRequest<CartItemAddedResponse>({
                            method: 'POST',
                            url: `${ApiEndpoints.CARTS}/${cartId}`,
                            baseUrl: process.env.API_URL,
                            body: { product_id: productId, quantity: 1 },
                        });

                    expect(status).toBe(200);
                    expect(
                        CartItemAddedResponseSchema.parse(body)
                    ).toBeTruthy();
                });

                await test.step('Delete product via DELETE /products/:id', async () => {
                    const { status, body } = await apiRequest<ConflictResponse>(
                        {
                            method: 'DELETE',
                            url: productUrl(productId),
                            baseUrl: process.env.API_URL,
                            headers: process.env.ADMIN_ACCESS_TOKEN,
                        }
                    );

                    expect(status).toBe(409);
                    expect(ConflictResponseSchema.parse(body)).toBeTruthy();
                });
            }
        );
    });
});
