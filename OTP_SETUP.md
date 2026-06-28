# Gmail OTP / Forgot Password Setup

This project now supports:

- OTP email verification before registration is completed
- Forgot Password flow from the login page
- Gmail SMTP sending through Nodemailer

## Backend setup

Open:

```txt
backend/.env
```

Add or update these values:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your_gmail@gmail.com
SMTP_PASS=your_16_digit_gmail_app_password_without_spaces
SMTP_FROM="Lab Inventory System <your_gmail@gmail.com>"
OTP_EXPIRES_MINUTES=10
EMAIL_DEBUG=false
```

Use a Gmail App Password, not your normal Gmail password.

## Install new backend dependency

From the backend folder:

```powershell
cd "C:\Users\uella blainne\Desktop\Third Year\2nd Sem\WebMobSys\inventory-system\backend"
npm.cmd install
```

This installs `nodemailer`.

## Run migration manually if needed

The backend auto-creates the OTP table when it starts. If you want to run the SQL manually:

```powershell
cd "C:\Users\uella blainne\Desktop\Third Year\2nd Sem\WebMobSys\inventory-system"

& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -h 127.0.0.1 -p 5433 -U postgres -d lab_inventory_db -f ".\database\migrations\003_auth_otp_password_reset.sql"
```

## Run the system

Backend:

```powershell
cd "C:\Users\uella blainne\Desktop\Third Year\2nd Sem\WebMobSys\inventory-system\backend"
npm.cmd run dev
```

Frontend:

```powershell
cd "C:\Users\uella blainne\Desktop\Third Year\2nd Sem\WebMobSys\inventory-system\frontend"
npm.cmd run dev
```

Open Chrome:

```powershell
Start-Process chrome "http://localhost:5173/"
```

## Testing without Gmail

If you keep:

```env
EMAIL_DEBUG=true
SMTP_USER=
SMTP_PASS=
```

the OTP will appear in the backend terminal instead of being emailed. This is useful for testing before setting up Gmail.
