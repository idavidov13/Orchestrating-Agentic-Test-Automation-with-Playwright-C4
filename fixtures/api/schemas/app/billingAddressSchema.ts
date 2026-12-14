import { z } from 'zod/v4';
import type { output as zOutput } from 'zod/v4';

/*
 * Source: the checkout Billing Address step on the live app. The user enters
 * country, postal code and house number; GET /postcode-lookup then fills
 * street, city and state. POST /invoices rejects a city that does not belong
 * to the country, so the test keeps the looked-up values. The country is the
 * label of an option in the Country select.
 */

/**
 * Schema for the billing-address input the user types at checkout.
 */
export const BillingAddressSchema = z.strictObject({
    country: z.string().min(1),
    postalCode: z.string().min(1),
    houseNumber: z.string().min(1),
});

// Type exports
export type BillingAddress = zOutput<typeof BillingAddressSchema>;
