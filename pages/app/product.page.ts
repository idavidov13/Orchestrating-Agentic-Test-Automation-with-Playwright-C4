import { expect, Locator, Page } from '@playwright/test';
import { Messages } from '../../enums/app/app';

/**
 * Page Object for the product detail page (`/product/{id}`).
 */
export class ProductPage {
    constructor(private readonly page: Page) {}

    // ==================== Locators ====================

    productHeading(name: string): Locator {
        return this.page.getByRole('heading', { level: 1, name, exact: true });
    }

    get quantityInput(): Locator {
        return this.page.getByRole('spinbutton', { name: 'Quantity' });
    }

    get addToCartButton(): Locator {
        return this.page.getByRole('button', { name: 'Add to cart' });
    }

    // ==================== Feedback Locators ====================

    get addedToCartAlert(): Locator {
        return this.page.getByRole('alert').filter({
            hasText: Messages.PRODUCT_ADDED_TO_CART,
        });
    }

    // ==================== Actions ====================

    /**
     * Adds the currently opened product to the shopping cart.
     *
     * @returns {Promise<void>} Resolves when the button has been clicked.
     */
    async addToCart(): Promise<void> {
        await this.addToCartButton.click();
    }

    /**
     * Adds the product to the cart and verifies the confirmation alert.
     *
     * @returns {Promise<void>} Resolves when the alert is visible.
     */
    async addToCartAndVerify(): Promise<void> {
        await this.addToCart();
        await expect(this.addedToCartAlert).toBeVisible();
    }
}
