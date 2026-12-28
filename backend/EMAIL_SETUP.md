# Email Notification Setup Guide

## Configure Email Notifications

The system can now send email alerts when trains are delayed!

### Step 1: Set Up Email Configuration

You need to configure your email credentials. There are two ways:

#### Option A: Using Environment Variables (Recommended)

Create a `.env` file in the `backend` folder:

```
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587
SENDER_EMAIL=your-email@gmail.com
SENDER_PASSWORD=your-app-password
```

#### Option B: Edit notification_service.py Directly

Open `backend/notification_service.py` and update the EMAIL_CONFIG:

```python
EMAIL_CONFIG = {
    'smtp_server': 'smtp.gmail.com',
    'smtp_port': 587,
    'sender_email': 'your-email@gmail.com',
    'sender_password': 'your-app-password',
    'use_tls': True
}
```

### Step 2: Generate App Password (For Gmail)

If using Gmail:

1. Go to your Google Account: https://myaccount.google.com/
2. Click on **Security**
3. Enable **2-Step Verification** (if not already enabled)
4. Go to **App passwords**
5. Select **Mail** and your device
6. Click **Generate**
7. Copy the 16-character password
8. Use this password in the configuration (not your regular Gmail password)

### Step 3: Install Dependencies

```bash
cd backend
pip install -r requirements.txt
```

### Step 4: Register Your Email

Use the API to register your email for notifications:

```bash
curl -X POST http://localhost:5000/api/user/YOUR_USERNAME/email \
  -H "Content-Type: application/json" \
  -d '{"email": "your-email@example.com"}'
```

Or use the frontend - go to Notification Settings and add your email.

### Step 5: Test Email Notification

```bash
curl -X POST http://localhost:5000/api/test-email \
  -H "Content-Type: application/json" \
  -d '{
    "email": "your-email@example.com",
    "train_name": "Rajdhani Express",
    "train_id": "12951",
    "delay": 25
  }'
```

### How It Works

When a train delay exceeds your threshold:
1. ✅ In-app notification (bell icon)
2. ✅ Email notification sent to your registered email
3. ✅ Browser notification (if enabled)

### Email Template

The email includes:
- Train name and ID
- Current delay time
- Notification timestamp
- Links to view live status and search alternatives
- Professional HTML formatting

### Supported Email Providers

- ✅ Gmail (smtp.gmail.com:587)
- ✅ Outlook/Hotmail (smtp-mail.outlook.com:587)
- ✅ Yahoo (smtp.mail.yahoo.com:587)
- ✅ Any SMTP server

### Troubleshooting

**Email not sending?**
- Check backend console for error messages
- Verify your app password is correct
- Make sure 2-factor authentication is enabled (for Gmail)
- Check if your email provider blocks SMTP connections

**Common Gmail Issues:**
- Use App Password, not your regular password
- Enable 2-Step Verification first
- Check "Less secure app access" is enabled (older accounts)
