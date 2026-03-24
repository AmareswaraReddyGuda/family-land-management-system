import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os
from dotenv import load_dotenv

def send_real_email_otp(recipient_email: str, otp_code: str):
    """
    Sends a real OTP code to the provided email address via Gmail SMTP.
    """
    env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
    load_dotenv(env_path, override=True)
    
    sender_email = os.environ.get("SMTP_EMAIL", "your-email@gmail.com")
    sender_password = os.environ.get("SMTP_APP_PASSWORD", "your-16-digit-app-password")

    if not sender_email or sender_email == "your-email@gmail.com" or not sender_password or sender_password == "your-16-digit-app-password":
        print(f"[DEV WARNING] Real Email SMTP is not configured in backend/.env. Falling back to stdout. OTP for {recipient_email}: {otp_code}")
        return False
        
    try:
        import ssl
        
        msg = MIMEMultipart()
        msg['From'] = f"GeoTenant Auth <{sender_email}>"
        msg['To'] = recipient_email
        msg['Subject'] = "Your Login Verification Code"

        body = f"""
        Hello,

        Your one-time password (OTP) to securely log in is:
        
        {otp_code}

        This code will expire in 5 minutes.
        If you did not request this code, you can safely ignore this email.

        Thanks,
        The System
        """
        
        msg.attach(MIMEText(body, 'plain'))

        # Ultimate Network Bypass for Local Windows Environments
        # 1. Disable strict SSL verification to bypass local Antivirus proxy interception
        context = ssl.create_default_context()
        context.check_hostname = False
        context.verify_mode = ssl.CERT_NONE
        
        # 2. Hardcode Google's IPv4 cluster to bypass Router IPv6 blackholing
        server = smtplib.SMTP("142.251.16.109", 587, timeout=20)
        server.ehlo("smtp.gmail.com")
        server.starttls(context=context)
        server.ehlo("smtp.gmail.com")
        server.login(sender_email, sender_password)
        server.send_message(msg)
        server.quit()
        
        return True
    except Exception as e:
        print(f"[ERROR] Failed to dispatch email. Check SMTP credentials. Exception: {str(e)}")
        # We don't want to crash the request completely, so we fallback
        return False
