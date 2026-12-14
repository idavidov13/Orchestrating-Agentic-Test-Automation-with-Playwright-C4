import { fakerDE } from '@faker-js/faker';
import { Countries } from '../../../enums/app/app';
import {
    BillingAddress,
    BillingAddressSchema,
} from '../../../fixtures/api/schemas/app/billingAddressSchema';

/**
 * Generates the billing-address input for checkout with randomized data.
 * Street, city and state are not generated: the app's postcode lookup
 * fills them, and the invoice API only accepts its values.
 *
 * @param {Partial<BillingAddress>} overrides - Optional fields to override.
 * @returns {BillingAddress} An address matching BillingAddressSchema.
 *
 * @example
 * const address = generateBillingAddress({ houseNumber: '42' });
 */
export const generateBillingAddress = (
    overrides?: Partial<BillingAddress>
): BillingAddress => {
    const defaultAddress: BillingAddress = {
        // Pinned: the postal code and house number generators below are German.
        country: Countries.GERMANY,
        postalCode: fakerDE.location.zipCode(),
        houseNumber: fakerDE.location.buildingNumber(),
    };

    return BillingAddressSchema.parse({ ...defaultAddress, ...overrides });
};
