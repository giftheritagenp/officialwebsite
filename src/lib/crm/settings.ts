/** Full buyer CRM sync and standalone transactional order confirmations share
 * the durable Payload outbox/runner. The email-only switch never enables
 * Twenty, marketing, or saved-bag recovery. Both are off by default. */
export const fullCrmEnabled = () => process.env.CRM_ENABLED === "true";
export const orderConfirmationEnabled = () => fullCrmEnabled()
  || process.env.ORDER_CONFIRMATION_EMAIL_ENABLED === "true";
