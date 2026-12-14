import { faker } from '@faker-js/faker';
import { Co2Rating } from '../../../enums/app/app';
import {
    ProductRequest,
    ProductRequestSchema,
} from '../../../fixtures/api/schemas/app/productSchema';

/** Existing catalogue ids a new product must reference. */
export type ProductReferences = {
    category_id: string;
    brand_id: string;
    product_image_id: string;
};

/**
 * Generates a valid POST/PUT /products payload with randomized data.
 * The category, brand and image must already exist, so their ids are passed in.
 *
 * @param {ProductReferences} references - Ids of an existing category, brand and image.
 * @param {Partial<ProductRequest>} overrides - Optional fields to override.
 * @returns {ProductRequest} A payload matching ProductRequestSchema.
 *
 * @example
 * const product = generateProduct(references, { is_rental: true });
 */
export const generateProduct = (
    references: ProductReferences,
    overrides?: Partial<ProductRequest>
): ProductRequest => {
    const defaultProduct: ProductRequest = {
        name: `${faker.commerce.productName()} ${faker.string.alphanumeric(8)}`,
        description: faker.commerce.productDescription(),
        price: Number(faker.commerce.price({ min: 1, max: 100 })),
        is_location_offer: faker.datatype.boolean(),
        is_rental: false,
        co2_rating: faker.helpers.enumValue(Co2Rating),
        ...references,
    };

    return ProductRequestSchema.parse({ ...defaultProduct, ...overrides });
};
