import { ApiEndpoints } from '../../../enums/app/app';
import {
    BrandListResponse,
    BrandListResponseSchema,
} from '../../../fixtures/api/schemas/app/brandSchema';
import {
    MethodNotAllowedResponse,
    MethodNotAllowedResponseSchema,
} from '../../../fixtures/api/schemas/util/errorResponseSchema';
import { expect, test } from '../../../fixtures/pom/test-options';

/*
 * Contract: docs/openAPI.json, GET /brands (operationId getBrands).
 * Public endpoint (no security), no path or query parameters, no body:
 * the 401, 403, body-validation and parameter-fuzz rows do not apply.
 */
test.describe('GET /brands', () => {
    // SCOPE: 404 not producible on collection route: cut by Ivan Davidov

    test(
        'should return 200 and a list of brands without a token',
        { tag: '@api' },
        async ({ apiRequest }) => {
            const { status, body } =
                await test.step('When GET /brands is called without a token', async () =>
                    apiRequest<BrandListResponse>({
                        method: 'GET',
                        url: ApiEndpoints.BRANDS,
                        baseUrl: process.env.API_URL,
                    }));

            await test.step('Then the response is 200 and a non-empty brand list', async () => {
                expect(status).toBe(200);
                expect(BrandListResponseSchema.parse(body)).toBeTruthy();
                expect(body.length).toBeGreaterThan(0);
            });
        }
    );

    test(
        'should return 200 and a list of brands with a valid token',
        { tag: '@api' },
        async ({ apiRequest }) => {
            const { status, body } =
                await test.step('When GET /brands is called with a valid token', async () =>
                    apiRequest<BrandListResponse>({
                        method: 'GET',
                        url: ApiEndpoints.BRANDS,
                        baseUrl: process.env.API_URL,
                        headers: process.env.ACCESS_TOKEN,
                    }));

            await test.step('Then the response is 200 and a non-empty brand list', async () => {
                expect(status).toBe(200);
                expect(BrandListResponseSchema.parse(body)).toBeTruthy();
                expect(body.length).toBeGreaterThan(0);
            });
        }
    );

    const unsupportedMethods = ['PUT', 'PATCH', 'DELETE'] as const;

    for (const method of unsupportedMethods) {
        test(
            `should return 405 for ${method} /brands`,
            { tag: '@api' },
            async ({ apiRequest }) => {
                const { status, body } =
                    await test.step(`When ${method} /brands is called`, async () =>
                        apiRequest<MethodNotAllowedResponse>({
                            method,
                            url: ApiEndpoints.BRANDS,
                            baseUrl: process.env.API_URL,
                            headers: process.env.ACCESS_TOKEN,
                        }));

                await test.step('Then the response is 405 with a message', async () => {
                    expect(status).toBe(405);
                    expect(
                        MethodNotAllowedResponseSchema.parse(body)
                    ).toBeTruthy();
                });
            }
        );
    }
});
