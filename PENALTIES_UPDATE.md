# Penalties Tab Update

Added a new **Penalties** tab below Alerts.

Features:
- Lab Administrator can add penalty records using a form.
- Form fields: Section, Warning Number, Penalty.
- Penalties are rendered as cards in the Penalties page.
- Created By is automatically saved from the logged-in user, not typed manually.
- Backend table: `penalties`.
- API route: `/api/penalties`.

Run the backend once after extracting so PostgreSQL can create the new table automatically.
