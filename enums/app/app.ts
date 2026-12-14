/**
 * Application-specific constants.
 * Add your application's repeated string values here.
 *
 * @example
 * ```ts
 * import { Messages, ApiEndpoints } from '../../enums/app/app';
 *
 * await expect(page.getByText(Messages.LOGIN_ERROR)).toBeVisible();
 * ```
 */

/** Common UI messages — every value verified against the live demo app */
export enum Messages {
    LOGIN_ERROR = 'Invalid email or password',
    EMAIL_REQUIRED = 'Email is required',
    PASSWORD_REQUIRED = 'Password is required',
    EMAIL_FORMAT_INVALID = 'Email format is invalid',
    OUT_OF_STOCK = 'Out of stock',
    PRODUCT_ADDED_TO_CART = 'Product added to shopping cart.',
    PAYMENT_SUCCESSFUL = 'Payment was successful',
    ORDER_CONFIRMED = 'Thanks for your order!',
    POSTAL_CODE_FORMAT_INVALID = 'The postal code format is not valid for the selected country.',
}

/** UI route paths */
export enum AppRoutes {
    LOGIN = '/auth/login',
}

/** Checkout payment-method options, as labelled in the Payment Method select */
export enum PaymentMethods {
    CASH_ON_DELIVERY = 'Cash on Delivery',
}

/** Checkout billing-address country options, as labelled in the Country select */
export enum Countries {
    GERMANY = 'Germany',
}

/** API endpoint paths */
export enum ApiEndpoints {
    LOGIN = '/users/login',
    LOGOUT = '/users/logout',
    CURRENT_USER = '/users/me',
    REGISTER = '/users/register',
    BRANDS = '/brands',
    PRODUCTS = '/products',
    CARTS = '/carts',
    POSTCODE_LOOKUP = '/postcode-lookup',
}

/**
 * GET /products query-parameter values (docs/openAPI.json, operationId getProducts).
 * `between` and `sort` take the documented `column,...` formats.
 */
export enum ProductQuery {
    SORT_NAME_ASC = 'name,asc',
    SORT_NAME_DESC = 'name,desc',
    SORT_PRICE_ASC = 'price,asc',
    SORT_PRICE_DESC = 'price,desc',
    RENTAL = 'true',
}

/** Price bounds for the GET /products `between=price,MIN,MAX` filter */
export enum ProductPriceRange {
    MIN = 10,
    MAX = 30,
}

/** Product CO2 ratings: A from the contract example, B-E from live catalogue data */
export enum Co2Rating {
    A = 'A',
    B = 'B',
    C = 'C',
    D = 'D',
    E = 'E',
}

/** Pagination values for the GET /products `page` parameter */
export enum ProductPagination {
    SECOND_PAGE = 2,
}

/**
 * Auth state files written by the setup projects
 * (`tests/app/auth-api.setup.ts` and `tests/app/auth.setup.ts`).
 */
export enum StorageStatePaths {
    APP = '.auth/app/appStorageState.json',
    API_ACCESS_TOKEN = '.auth/app/apiAccessToken.json',
    API_ADMIN_ACCESS_TOKEN = '.auth/app/apiAdminAccessToken.json',
}
