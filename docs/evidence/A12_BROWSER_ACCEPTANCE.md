# A12 Admin editor browser acceptance

Date: 8 December 2026. Environment: disposable local PostgreSQL 18 database `qawam_demo_a12`, loopback app on port 3188, synthetic Owner and Staff accounts, and an isolated Chrome CDP session. No remote database or order placement was involved. The script uses the synthetic `everyday-shampoo` row because the seeded whey product has additional category-specific requirements that obscure the general editor recovery cases.

## Verified

- Owner and Staff changed the English product title, chose to stay on the editor after the unsaved-change confirmation, then chose to leave. The original title remained after returning to the editor.
- Each role submitted a country value beyond the server limit. The editor retained the value, showed a field issue, and its issue action focused and scrolled the country control into view. Correcting the value cleared the issue; save and reload preserved the correction.
- Each role changed the pack unit to `count` and entered a fractional amount. The server mapped the parent pack issue to the amount control. The issue action focused and scrolled to the control; restoring the original unit and amount cleared the issue, and save/reload preserved the original pack.
- The Owner saved the existing optional attribute assignments for Facial Cleansers without changing them.
- The seeded demo image removal confirmation was exercised in the disposable product row as a prerequisite for the ordinary product save schema.

The Staff pack continuation was completed manually after the browser helper exposed a race: it tried to focus the number input before layout gave it a visible box. The helper now waits for nonzero dimensions and scrolls the control into view before focusing it. A follow-up changed the image-removal scenario to activate its native confirmation with Enter; that scenario still needs a browser rerun. The Staff role-boundary replay and visibility assertions did not complete and remain open, as do broader destructive-action keyboard confirmations.

## Evidence files

- `a12-acceptance.browser.mjs` automates the Owner and Staff editor scenarios, Owner assignment save, and the pending Staff role-boundary assertions.
- `a12-browser/owner-country-error.png`
- `a12-browser/owner-pack-error.png`

The available screenshots are from the Owner run. Staff country and pack assertions completed in the browser; the initial Staff run stopped before its screenshot step because of the harness timing issue, and the manual continuation verified the pack correction/save/reload.

The A12 checklist remains open until the remaining authorization and destructive-action scenarios are verified.
