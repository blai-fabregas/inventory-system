# Multi-Item Room Borrowing + Philippine Time Update

Updates included:

1. The room borrowing modal now lets users select multiple inventory items / serial codes.
2. Each selected item has its own quantity input.
3. Borrowing a room deducts all selected items from the inventory.
4. Returning a room returns all selected items back to the inventory.
5. Room monitor display shows the borrower's name and the selected borrowed items.
6. Room borrowing times are now built and displayed using Philippine time (`Asia/Manila`).
7. The backend stores room borrowing time columns as `TIMESTAMPTZ` and automatically migrates older timestamp columns safely.

Run the backend once after extracting so the database can create the new `room_borrowing_items` table automatically.
