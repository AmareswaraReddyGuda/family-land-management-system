import os
from twilio.rest import Client
from dotenv import load_dotenv

env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), '.env')
load_dotenv(dotenv_path=env_path)

# Twilio Configuration
# These must be set in the environment or a .env file
TWILIO_ACCOUNT_SID = os.environ.get("TWILIO_ACCOUNT_SID")
TWILIO_AUTH_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN")
TWILIO_PHONE_NUMBER = os.environ.get("TWILIO_PHONE_NUMBER")

def send_real_sms_otp(recipient_phone: str, otp_code: str):
    """
    Sends a real OTP code to the provided phone number via Twilio SMS.
    """
    print("--- [TWILIO DIAGNOSTICS] ---")
    print(f"SID type: {type(TWILIO_ACCOUNT_SID)} | len: {len(str(TWILIO_ACCOUNT_SID))}")
    print(f"TOKEN type: {type(TWILIO_AUTH_TOKEN)} | len: {len(str(TWILIO_AUTH_TOKEN))}")
    print(f"PHONE type: {type(TWILIO_PHONE_NUMBER)} | len: {len(str(TWILIO_PHONE_NUMBER))}")
    print("----------------------------")

    if not TWILIO_ACCOUNT_SID or not TWILIO_AUTH_TOKEN or not TWILIO_PHONE_NUMBER:
        print(f"\n[DEV WARNING] Twilio SMS API is not configured.")
        print(f"Missing one of TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER.")
        print(f"Falling back to stdout. SMS OTP for {recipient_phone}: {otp_code}\n")
        return False
        
    try:
        print("[INFO] Attempting to dispatch Twilio client...")
        client = Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
        
        message_body = f"Your SaaS GeoTenant login OTP is: {otp_code}. This code expires in 5 minutes."
        
        message = client.messages.create(
            body=message_body,
            from_=TWILIO_PHONE_NUMBER,
            to=recipient_phone
        )
        
        print(f"[INFO] Dispatched Twilio SMS to {recipient_phone}. SID: {message.sid}")
        return True
    except Exception as e:
        print(f"[ERROR] Failed to dispatch real SMS via Twilio. Exception: {str(e)}")
        # Fallback to true so the UI knows they theoretically proceeded
        # In pure production you might want to throw a hard 500
        return False
