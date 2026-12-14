import { expect, Locator, Page } from '@playwright/test';
import { ApiEndpoints, Messages, PaymentMethods } from '../../enums/app/app';
import { BillingAddress } from '../../fixtures/api/schemas/app/billingAddressSchema';

/**
 * Page Object for the checkout wizard (`/checkout`):
 * Cart -> Sign in -> Billing Address -> Payment -> confirmation.
 *
 * Every step keeps its own "Proceed to checkout" button in the DOM, so the
 * step buttons use their test ids to stay unambiguous.
 */
export class CheckoutPage {
    constructor(private readonly page: Page) {}

    // ==================== Locators: Cart ====================

    cartItem(name: string): Locator {
        return this.page.getByRole('cell', { name, exact: true });
    }

    get proceedFromCartButton(): Locator {
        return this.page.getByTestId('proceed-1');
    }

    // ==================== Locators: Sign in ====================

    get proceedAsSignedInButton(): Locator {
        return this.page.getByTestId('proceed-2');
    }

    // ==================== Locators: Billing Address ====================

    get countrySelect(): Locator {
        return this.page.getByLabel('Country');
    }

    get postalCodeInput(): Locator {
        return this.page.getByLabel('Postal code');
    }

    get houseNumberInput(): Locator {
        return this.page.getByLabel('House number');
    }

    get stateInput(): Locator {
        return this.page.getByLabel('State');
    }

    get proceedFromBillingButton(): Locator {
        return this.page.getByTestId('proceed-3');
    }

    // ==================== Locators: Payment ====================

    get paymentMethodSelect(): Locator {
        return this.page.getByLabel('Payment Method');
    }

    get checkPaymentButton(): Locator {
        return this.page.getByRole('button', { name: 'Check payment' });
    }

    get confirmButton(): Locator {
        return this.page.getByRole('button', { name: 'Confirm' });
    }

    // ==================== Feedback Locators ====================

    get paymentSuccessMessage(): Locator {
        return this.page.getByText(Messages.PAYMENT_SUCCESSFUL);
    }

    get orderConfirmationMessage(): Locator {
        return this.page.getByText(Messages.ORDER_CONFIRMED);
    }

    get postalCodeFormatError(): Locator {
        return this.page.getByRole('alert').filter({
            hasText: Messages.POSTAL_CODE_FORMAT_INVALID,
        });
    }

    // ==================== Actions ====================

    /**
     * Leaves the cart step for the sign-in step.
     *
     * @returns {Promise<void>} Resolves when the button has been clicked.
     */
    async proceedFromCart(): Promise<void> {
        await this.proceedFromCartButton.click();
    }

    /**
     * Continues past the sign-in step when the user is already signed in.
     *
     * @returns {Promise<void>} Resolves when the button has been clicked.
     */
    async proceedAsSignedInUser(): Promise<void> {
        await this.proceedAsSignedInButton.click();
    }

    /**
     * Enters country, postal code and house number, waits for the postcode
     * lookup to fill street, city and state, then continues to payment.
     *
     * @param {BillingAddress} address - The billing-address input to enter.
     * @returns {Promise<void>} Resolves when the button has been clicked.
     */
    async fillBillingAddress(address: BillingAddress): Promise<void> {
        await this.countrySelect.selectOption({ label: address.country });
        const lookup = this.page.waitForResponse(
            (response) =>
                response.url().includes(ApiEndpoints.POSTCODE_LOOKUP) &&
                response.ok()
        );
        await this.postalCodeInput.fill(address.postalCode);
        await this.houseNumberInput.fill(address.houseNumber);
        await this.houseNumberInput.blur();
        await lookup;
        // State starts empty (street and city come prefilled from the profile),
        // so a filled state proves the lookup populated the address.
        await expect(this.stateInput).not.toHaveValue('');
        await this.proceedFromBillingButton.click();
    }

    /**
     * Selects a payment method and checks the payment.
     *
     * @param {PaymentMethods} method - The payment method to select.
     * @returns {Promise<void>} Resolves when the payment check was clicked.
     */
    async payWith(method: PaymentMethods): Promise<void> {
        await this.paymentMethodSelect.selectOption({ label: method });
        await this.checkPaymentButton.click();
    }

    /**
     * Selects a payment method, checks it and verifies the success message.
     *
     * @param {PaymentMethods} method - The payment method to select.
     * @returns {Promise<void>} Resolves when the success message is visible.
     */
    async payWithAndVerify(method: PaymentMethods): Promise<void> {
        await this.payWith(method);
        await expect(this.paymentSuccessMessage).toBeVisible();
    }

    /**
     * Confirms the order on the payment step.
     *
     * @returns {Promise<void>} Resolves when the button has been clicked.
     */
    async confirmOrder(): Promise<void> {
        await this.confirmButton.click();
    }
}
