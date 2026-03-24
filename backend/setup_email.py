import os
from pathlib import Path
from dotenv import load_dotenv, set_key

env_path = Path('C:/Users/thanu/Desktop/family_members_land_management_system/backend/.env')

print("\n--- GeoTenant Real Email OTP Setup ---")
print("To send real OTP emails, we need your Gmail SMTP credentials.")
print("1. Ensure your Google Account has '2-Step Verification' ON.")
print("2. Go to Google Account -> Security -> App Passwords and generate a 16-character password.")
print("--------------------------------------\n")

email = input("Enter your Gmail Address (e.g., yourname@gmail.com): ").strip()
password = input("Enter your 16-character App Password (no spaces): ").strip().replace(" ", "")

if not email or not password:
    print("Email and Password are required. Setup aborted.")
    exit(1)

# Preserve existing env vars and add new ones
if not env_path.exists():
    env_path.touch()

set_key(dotenv_path=str(env_path), key_to_set="SMTP_EMAIL", value_to_set=email)
set_key(dotenv_path=str(env_path), key_to_set="SMTP_APP_PASSWORD", value_to_set=password)

print("\n[SUCCESS] SMTP Credentials securely saved to backend/.env!")
print("The backend will automatically pick these up and start dispatching real OTPs!")
