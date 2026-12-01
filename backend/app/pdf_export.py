import io
import os
from typing import List

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Image as RLImage
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .mongo_db import read_image_from_gridfs


def generate_case_pdf(case: dict, timeline: List[dict], uploads_dir: str = "") -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "CaseTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "CaseSub",
        parent=styles["Normal"],
        fontSize=10,
        textColor=colors.HexColor("#475569"),
        spaceAfter=12,
    )
    section_style = ParagraphStyle(
        "SectionHeader",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=colors.HexColor("#1e3a8a"),
        spaceBefore=12,
        spaceAfter=6,
    )

    elements = []
    elements.append(Paragraph("SAFERETURN — MISSING PERSON CASE DOSSIER", title_style))
    elements.append(
        Paragraph(
            f"Case Number: <b>{case['case_number']}</b> &nbsp;|&nbsp; "
            f"Status: <b>{case['status']}</b> &nbsp;|&nbsp; Priority: <b>{case['priority']}</b>",
            subtitle_style,
        )
    )

    photo_bytes = read_image_from_gridfs(os.path.basename(case["photo_path"]))
    if photo_bytes:
        try:
            img = RLImage(io.BytesIO(photo_bytes), width=48 * mm, height=58 * mm)
            elements.append(img)
            elements.append(Spacer(1, 8))
        except Exception:
            pass

    elements.append(Paragraph("Subject Profile & Last Seen Details", section_style))
    details_data = [
        ["Full Name", case["person_name"], "Age / Gender", f"{case['age']} yrs / {case['gender']}"],
        ["City", case["city"], "Last Seen Date", case["last_seen_date"]],
        ["Last Seen Location", case["last_seen_location"], "Height", f"{case.get('height_cm') or 'N/A'} cm"],
        ["Identifying Marks", case.get("identifying_marks") or "None noted", "Clothing", case.get("clothing_description") or "N/A"],
        ["Complainant", case["complainant_name"], "Phone", case["complainant_phone"]],
        ["Complainant Email", case.get("complainant_email") or "N/A", "Assigned Officer", case["submitted_by"]],
    ]
    details_table = Table(details_data, colWidths=[34 * mm, 52 * mm, 34 * mm, 52 * mm])
    details_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f1f5f9")),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#f1f5f9")),
                ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#0f172a")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(details_table)

    elements.append(Paragraph("Case Investigation Timeline", section_style))
    if timeline:
        tl_rows = [["Timestamp (UTC)", "Event", "Details", "Actor"]]
        for ev in timeline:
            created = ev["created_at"]
            ts_str = created.strftime("%Y-%m-%d %H:%M") if hasattr(created, "strftime") else str(created)[:16]
            tl_rows.append([ts_str, ev["title"], ev["description"][:90], ev["actor"]])
        tl_table = Table(tl_rows, colWidths=[32 * mm, 38 * mm, 76 * mm, 26 * mm])
        tl_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e3a8a")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        elements.append(tl_table)
    else:
        elements.append(Paragraph("No timeline events recorded yet.", styles["Normal"]))

    doc.build(elements)
    buffer.seek(0)
    return buffer.read()
