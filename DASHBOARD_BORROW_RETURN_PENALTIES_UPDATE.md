# Dashboard Borrow/Return + Penalties Action Update

Added in this build:

- Dashboard now has **Borrow Item** and **Return Item** buttons.
- Borrow Item opens a fill-out form similar to room borrowing:
  - Student name
  - Student number
  - Section
  - Multiple inventory item / serial code selection
  - Quantity per item
  - Notes
  - No time field, as requested.
- Return Item opens a return form:
  - Select active borrowed item record
  - Return time field based on Philippine time
  - Return notes
- Borrowing items reduces inventory stock automatically.
- Returning items restores inventory stock automatically.
- Stock Movement History records the logged-in assistant automatically.
- Penalties cards now render:
  - Settle button
  - Edit button
  - Archive button
- Penalty records now support active, settled, and archived status.
