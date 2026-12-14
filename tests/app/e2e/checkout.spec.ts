import { expect, test } from '../../../fixtures/pom/test-options';
import { PaymentMethods } from '../../../enums/app/app';
import { generateBillingAddress } from '../../../test-data/factories/app/address.factory';

/**
 * Core purchase journey: the `chromium` project loads the signed-in storage
 * state, and each test gets a fresh browser context, so the cart starts empty.
 * The placed order becomes an invoice of the test user's own (no shared state).
 */
test.describe('e2e checkout', () => {
    test.beforeEach(async ({ appPage }) => {
        await appPage.openHomePage();
    });

    test(
        'should buy a product and receive an order confirmation',
        { tag: '@e2e' },
        async ({ appPage, productPage, checkoutPage }) => {
            const billingAddress = generateBillingAddress();
            let productName = '';

            await test.step('GIVEN user is signed in on the home page', async () => {
                await expect(appPage.nav.userMenu).toBeVisible();
                await expect(appPage.availableProductCards).not.toHaveCount(0);
            });

            await test.step('WHEN user adds an in-stock product to the cart', async () => {
                productName = await appPage.openFirstAvailableProduct();
                await expect(
                    productPage.productHeading(productName)
                ).toBeVisible();
                const quantity = await productPage.quantityInput.inputValue();
                await productPage.addToCartAndVerify();
                await expect(appPage.nav.cartQuantity).toHaveText(quantity);
            });

            await test.step('AND user reviews the cart', async () => {
                await appPage.nav.openCart();
                await expect(checkoutPage.cartItem(productName)).toBeVisible();
                await checkoutPage.proceedFromCart();
                await checkoutPage.proceedAsSignedInUser();
            });

            await test.step('AND user enters a billing address and pays', async () => {
                await checkoutPage.fillBillingAddress(billingAddress);
                await checkoutPage.payWithAndVerify(
                    PaymentMethods.CASH_ON_DELIVERY
                );
                await checkoutPage.confirmOrder();
            });

            await test.step('THEN the order confirmation is shown', async () => {
                await expect(
                    checkoutPage.orderConfirmationMessage
                ).toBeVisible();
            });
        }
    );
});
