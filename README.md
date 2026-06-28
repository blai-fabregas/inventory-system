# Lab Inventory System — React + Express + PostgreSQL

This version is already prepared for a real PostgreSQL database connection.

Architecture:

```txt
React frontend  ->  Express backend API  ->  PostgreSQL database
localhost:5173     localhost:5000          lab_inventory_db
```

The browser does **not** connect directly to PostgreSQL. That is intentional because exposing PostgreSQL credentials in frontend code is unsafe. The backend handles database queries, login, registration, password hashing, and inventory transactions.

---

## Included Features

- Login and registration before entering the inventory system
- PostgreSQL `users` table with bcrypt password hashing
- JWT session token authentication
- Inventory item listing from PostgreSQL
- Search, category filter, and status filter
- Add/edit/archive inventory records
- Stock movement history
- Maintenance/attention alerts
- Dashboard summary
- Room 301 Excel inventory seed data

---

## Demo Admin Account

The backend automatically creates this account when it starts and does not find an admin user yet:

```txt
Email: admin@lab.local
Password: admin123
```

You can change this inside `backend/.env`.

---

## 1. Create the PostgreSQL Database

Open **pgAdmin Query Tool** or PostgreSQL terminal and create the database:

```sql
CREATE DATABASE lab_inventory_db;
```

Then open a terminal from the project root:

```powershell
cd "C:\Users\ACER PREDATOR 300\Desktop\inventory-system"
```

Run the migration and seed file:

```powershell
psql -U postgres -d lab_inventory_db -f database/migrations/001_init.sql
psql -U postgres -d lab_inventory_db -f database/migrations/002_upgrade_auth_users.sql
psql -U postgres -d lab_inventory_db -f database/seeds/room301_inventory_seed.sql
```

If `psql` is not recognized, use pgAdmin instead:

1. Open pgAdmin.
2. Create database named `lab_inventory_db`.
3. Open Query Tool for `lab_inventory_db`.
4. Copy and run the contents of `database/migrations/001_init.sql`.
5. Copy and run the contents of `database/migrations/002_upgrade_auth_users.sql`.
6. Copy and run the contents of `database/seeds/room301_inventory_seed.sql`.

---

## 2. Configure the Backend

Go to the backend folder:

```powershell
cd "C:\Users\ACER PREDATOR 300\Desktop\inventory-system\backend"
```

Copy the environment sample:

```powershell
copy .env.example .env
```

Open `backend/.env` and edit your PostgreSQL password:

```env
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/lab_inventory_db
JWT_SECRET=change_this_to_a_long_random_secret
```

Install backend dependencies:

```powershell
npm.cmd install
```

Run the backend API:

```powershell
npm.cmd run dev
```

The backend should run at:

```txt
http://localhost:5000
```

Test endpoint:

```txt
http://localhost:5000/api/health
```

---

## 3. Run the Frontend

Open a second terminal, then run:

```powershell
cd "C:\Users\ACER PREDATOR 300\Desktop\inventory-system\frontend"
npm.cmd install
npm.cmd run dev
```

Open:

```txt
http://localhost:5173
```

Login using:

```txt
admin@lab.local
admin123
```

---

## Important Folder Structure

```txt
inventory-system/
├── backend/                  Express API server
│   ├── src/
│   ├── package.json
│   └── .env.example
├── database/
│   ├── migrations/001_init.sql
│   ├── migrations/002_upgrade_auth_users.sql
│   └── seeds/room301_inventory_seed.sql
└── frontend/                 React + Vite app
    ├── src/
    ├── package.json
    └── vite.config.ts
```

---

## Common Errors

### Error: `password authentication failed for user postgres`

Your password in `backend/.env` is wrong. Fix this line:

```env
DATABASE_URL=postgresql://postgres:your_real_password@localhost:5432/lab_inventory_db
```

### Error: `database "lab_inventory_db" does not exist`

Create the database first:

```sql
CREATE DATABASE lab_inventory_db;
```

### Error: frontend loads but inventory data does not show

Make sure both servers are running:

```txt
Backend:  http://localhost:5000
Frontend: http://localhost:5173
```

Also check that this endpoint works:

```txt
http://localhost:5000/api/health
```

### PowerShell blocks npm

Use `npm.cmd` instead of `npm`:

```powershell
npm.cmd install
npm.cmd run dev
```

---

## Backend API Routes

```txt
POST /api/auth/login
POST /api/auth/register
GET  /api/auth/me
GET  /api/items
POST /api/items
PUT  /api/items/:id
PATCH /api/items/:id/archive
GET  /api/items/low-stock
GET  /api/categories
POST /api/categories
GET  /api/transactions
POST /api/transactions
GET  /api/reports/summary
```
