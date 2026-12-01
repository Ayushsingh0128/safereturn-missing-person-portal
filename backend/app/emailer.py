import os
import smtplib
from email.mime.text import MIMEText
from typing import Optional


def send_match_notification(
    to_email: Optional[str],
    person_name: str,
    case_number: str,
    sighting_location: str,
    confidence_percent: float,
) -> tuple[bool, str]:
    """
    Send an email alert to the complainant when an officer confirms a match.
    If SMTP env vars are not configured, returns (False, 'SMTP not configured (simulated)').
    """
    if not to_email:
        return False, "No complainant email on file"

    host = os.environ.get("SMTP_HOST")
    port = int(os.environ.get("SMTP_PORT", "587"))
    user = os.environ.get("SMTP_USER")
    password = os.environ.get("SMTP_PASSWORD")

    if not host or not user or not password:
        return False, f"Email alert queued/simulated for {to_email} (configure SMTP_HOST/USER/PASSWORD to send live)"

    body = (
        f"Good news regarding Case {case_number} ({person_name}).\n\n"
        f"An officer has verified a confirmed sighting match at {sighting_location} "
        f"with {confidence_percent}% facial similarity.\n\n"
        f"Please contact your local coordinating station immediately.\n"
        f"— SafeReturn Recovery Desk"
    )
    msg = MIMEText(body)
    msg["Subject"] = f"SafeReturn Alert: Confirmed Match for {person_name} ({case_number})"
    msg["From"] = user
    msg["To"] = to_email

    try:
        with smtplib.SMTP(host, port, timeout=10) as server:
            server.starttls()
            server.login(user, password)
            server.sendmail(user, [to_email], msg.as_string())
        return True, f"Email notification sent to {to_email}"
    except Exception as exc:
        return False, f"Email delivery failed: {exc}"
