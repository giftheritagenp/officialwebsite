# Contact form handoff

`/contact` sends a standard HTML `POST` directly to FormSubmit at the public address in `src/data/home.ts` (`brand.email`). The required `name`, `email`, `subject` and `message` fields are sent to `hello.giftheritagenp@gmail.com`; the visitor's `email` is used by FormSubmit for Reply-To. `_subject` sets an inbox-friendly subject, `_template` selects the table layout, and a hidden `_honey` field plus FormSubmit's **default reCAPTCHA** reduce spam. No client-side JavaScript, server email credentials or AJAX are required. FormSubmit displays its own verification/thank-you page after posting; the site does not claim delivery before the provider accepts it.

## Required first-use activation (site owner)

FormSubmit will **not deliver regular submissions until the recipient email is verified**. This cannot be done in code:

1. On the deployed `/contact` page, send a real test message and complete FormSubmit's verification step.
2. Open the activation message at `hello.giftheritagenp@gmail.com` (check Spam/Promotions too) and confirm the recipient address.
3. Send a *second* test message from a different email and verify that the message arrives at the recipient inbox, includes all four fields and replies to the test sender. Check spam if it does not appear.

If activation or subsequent mail fails, keep the visible `mailto:` address available for visitors, verify the endpoint in the page source still matches the intended inbox, and check FormSubmit's status/support. Browser QA can verify the request shape but cannot verify third-party email delivery without access to the inbox. [FormSubmit documentation](https://formsubmit.co/documentation) describes the endpoint, verification and form options.
