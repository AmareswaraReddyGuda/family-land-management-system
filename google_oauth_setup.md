# Google OAuth 2.0 Production Setup Guide

To fully enable the "Sign in with Google" button on your frontend, you need to create a real OAuth 2.0 Web Client ID via the Google Cloud Console and insert it into your React code.

Follow these exact steps:

## Step 1: Create a Google Cloud Project
1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Log in with your Google account.
3. In the top-left dropdown, click **New Project**.
4. Name your project (e.g., "GeoTenant App") and click **Create**.

## Step 2: Configure the OAuth Consent Screen
1. In the left sidebar, navigate to **APIs & Services** > **OAuth consent screen**.
2. Select **External** (unless you have a Google Workspace and want to restrict it to your organization) and click **Create**.
3. **App information**:
   * App name: "GeoTenant"
   * User support email: Select your email.
4. **Developer contact information**:
   * Email addresses: Enter your email.
5. Click **Save and Continue**.
6. On the **Scopes** screen, click **Save and Continue** (the defaults: email, profile, openid are sufficient).
7. On the **Test users** screen, click **Save and Continue**.
8. Go back to the **OAuth consent screen** summary page and click **PUBLISH APP** to push it to Production so anyone can log in.

## Step 3: Create the Credentials
1. In the left sidebar, click **Credentials**.
2. Click **+ CREATE CREDENTIALS** at the top and select **OAuth client ID**.
3. **Application type**: Select **Web application**.
4. **Name**: "React Frontend".
5. **Authorized JavaScript origins**:
   This is critical for security. You must add the exact URLs where your frontend is hosted.
   * Click **ADD URI** under Authorized JavaScript origins.
   * Enter: `http://localhost:5173` (or whichever port Vite runs on locally, e.g., `5174`, `5175`).
   * *If you deploy to production later (e.g., Vercel, Netlify), you MUST come back here and add that production HTTPS url too.*
6. **Authorized redirect URIs**:
   * Leave this blank (we are using the modern `@react-oauth/google` popup flow, not server redirects).
7. Click **Create**.

## Step 4: Inject into Code
1. A modal will pop up with your **Client ID** (it looks like a long string ending in `.apps.googleusercontent.com`). Copy it.
2. Open your code editor and go to `frontend_app/src/pages/LoginPage.jsx`.
3. Locate line ~81:
   ```jsx
   <GoogleOAuthProvider clientId="YOUR_GOOGLE_CLIENT_ID_HERE">
   ```
4. Replace `"YOUR_GOOGLE_CLIENT_ID_HERE"` with the exact Client ID you just copied.
5. Save the file. Vite will hot-reload, and the Google Login button will now function completely!
