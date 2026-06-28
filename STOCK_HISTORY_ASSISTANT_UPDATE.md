# Stock Movement History Assistant Update

This version updates Stock Movement History so staff names are recorded automatically from the logged-in user.

## Changes

- Added `Released By` column in Stock Movement History.
  - Shows the logged-in assistant for `stock_out` transactions.
  - This includes room/equipment borrowing.

- Added `Received By` column in Stock Movement History.
  - Shows the logged-in assistant for `returned` transactions.
  - This includes room/equipment returns.

- Removed manual `Performed By` input from the Stock Movement modal.
  - The backend now always uses `req.user.fullName`.
  - Users cannot manually type another assistant name.

## Backend behavior

- `/api/transactions` now returns:
  - `performed_by`
  - `released_by`
  - `received_by`

- Creating manual stock movements also records the logged-in account automatically.
