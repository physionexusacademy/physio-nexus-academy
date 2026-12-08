"""PNA certificate designs (A4 landscape PDF). Run: python3 make_certificates.py
Writes preview PDFs (sample details) to ./preview and blank PDFs (name, title, dates left empty) to ./blank."""
import math, os
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor, Color
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF

F = "/usr/share/fonts/truetype/liberation/"
for n, f in [("Serif", "LiberationSerif-Regular"), ("Serif-B", "LiberationSerif-Bold"), ("Serif-I", "LiberationSerif-Italic"), ("Serif-BI", "LiberationSerif-BoldItalic"), ("Sans", "LiberationSans-Regular"), ("Sans-B", "LiberationSans-Bold")]:
    pdfmetrics.registerFont(TTFont(n, F + f + ".ttf"))

NAVY, TEAL, GOLD, INK, MUTE, PAPER = HexColor("#123a63"), HexColor("#0a8f92"), HexColor("#b8924a"), HexColor("#1d2b3a"), HexColor("#6b7785"), HexColor("#fcfbf7")
W, H = 297 * mm, 210 * mm
HERE = os.path.dirname(os.path.abspath(__file__))
LOGO = os.path.join(HERE, "_logo-transparent.png")
CPD = os.path.join(HERE, "..", "..", "public", "cpd-approved-provider.png")
VERIFY = "physionexusacademy.com/verify"

def spaced(c, text, x, y, font, size, space=0, align="center", color=INK):
    c.setFont(font, size); c.setFillColor(color)
    w = pdfmetrics.stringWidth(text, font, size) + space * max(len(text) - 1, 0)
    x0 = x - w / 2 if align == "center" else x
    c.saveState()
    t = c.beginText(x0, y); t.setFont(font, size); t.setCharSpace(space); t.textOut(text); c.drawText(t)
    c.restoreState()

def wrap(text, font, size, maxw):
    out, line = [], ""
    for w in text.split():
        t = (line + " " + w).strip()
        if pdfmetrics.stringWidth(t, font, size) <= maxw: line = t
        else: out.append(line); line = w
    if line: out.append(line)
    return out

def diamond(c, x, y, r, color):
    p = c.beginPath(); p.moveTo(x, y + r); p.lineTo(x + r, y); p.lineTo(x, y - r); p.lineTo(x - r, y); p.close()
    c.setFillColor(color); c.drawPath(p, fill=1, stroke=0)

def divider(c, y, color=GOLD, half=55 * mm):
    c.setStrokeColor(color); c.setLineWidth(0.7)
    c.line(W / 2 - half, y, W / 2 - 5 * mm, y); c.line(W / 2 + 5 * mm, y, W / 2 + half, y)
    diamond(c, W / 2, y, 1.6 * mm, color)

def arc_text(c, text, cx, cy, r, mid_angle, font, size, color, space=0.0, inward=False):
    c.setFont(font, size); c.setFillColor(color)
    widths = [pdfmetrics.stringWidth(ch, font, size) + space for ch in text]
    total = sum(widths); ang = total / r
    a = mid_angle + (ang / 2 if not inward else -ang / 2)
    for ch, w in zip(text, widths):
        step = w / r
        a_c = a - step / 2 if not inward else a + step / 2
        c.saveState(); c.translate(cx + r * math.cos(a_c), cy + r * math.sin(a_c))
        c.rotate(math.degrees(a_c) - 90 if not inward else math.degrees(a_c) + 90)
        c.drawCentredString(0, 0, ch); c.restoreState()
        a = a - step if not inward else a + step

def seal(c, cx, cy, accent, label="OFFICIAL SEAL"):
    R = 14.5 * mm
    for i in range(36):                         # scalloped edge
        a = 2 * math.pi * i / 36; c.setFillColor(GOLD)
        c.circle(cx + R * math.cos(a), cy + R * math.sin(a), 1.5 * mm, stroke=0, fill=1)
    c.setFillColor(GOLD); c.circle(cx, cy, R - 0.4 * mm, stroke=0, fill=1)
    c.setFillColor(PAPER); c.circle(cx, cy, R - 2.4 * mm, stroke=0, fill=1)
    c.setStrokeColor(accent); c.setLineWidth(0.9); c.circle(cx, cy, R - 4.2 * mm, stroke=1, fill=0)
    arc_text(c, "PHYSIO NEXUS ACADEMY", cx, cy, R - 6.6 * mm, math.pi / 2, "Sans-B", 4.6, accent, 0.6)
    arc_text(c, "LEARN · APPLY · TRANSFORM LIVES", cx, cy, R - 7.4 * mm, 3 * math.pi / 2, "Sans-B", 3.7, accent, 0.3, inward=True)
    c.setFillColor(accent); c.setFont("Serif-B", 14.5); c.drawCentredString(cx, cy - 1.9 * mm, "PNA")
    diamond(c, cx - 6.7 * mm, cy + 0.2 * mm, 0.8 * mm, GOLD); diamond(c, cx + 6.7 * mm, cy + 0.2 * mm, 0.8 * mm, GOLD)

def frame(c, accent):
    c.setFillColor(PAPER); c.rect(0, 0, W, H, stroke=0, fill=1)
    c.saveState(); c.setFillAlpha(0.02)           # watermark
    ww = 120 * mm; c.drawImage(LOGO, W / 2 - ww / 2, H / 2 - ww * 702 / 922 / 2 + 6 * mm, ww, ww * 702 / 922, mask="auto"); c.restoreState()
    c.setStrokeColor(NAVY); c.setLineWidth(1.6); c.rect(8 * mm, 8 * mm, W - 16 * mm, H - 16 * mm, stroke=1, fill=0)
    c.setStrokeColor(GOLD); c.setLineWidth(0.6); c.rect(11 * mm, 11 * mm, W - 22 * mm, H - 22 * mm, stroke=1, fill=0)
    c.setStrokeColor(accent); c.setLineWidth(3)      # corner brackets
    L = 15 * mm
    for (x, y, dx, dy) in [(8 * mm, 8 * mm, 1, 1), (W - 8 * mm, 8 * mm, -1, 1), (8 * mm, H - 8 * mm, 1, -1), (W - 8 * mm, H - 8 * mm, -1, -1)]:
        c.line(x, y, x + dx * L, y); c.line(x, y, x, y + dy * L)
    c.setFillColor(accent); c.rect(W / 2 - 40 * mm, H - 8.8 * mm, 80 * mm, 1.6 * mm, stroke=0, fill=1)   # top tab

def qr_code(c, data, x, y, size, color=NAVY):
    w = qr.QrCodeWidget(data, barFillColor=color); b = w.getBounds(); bw, bh = b[2] - b[0], b[3] - b[1]
    d = Drawing(size, size, transform=[size / bw, 0, 0, size / bh, 0, 0]); d.add(w); renderPDF.draw(d, c, x, y)

KINDS = {
    "workshop": dict(accent=TEAL, title="CERTIFICATE OF COMPLETION", kicker="WORKSHOP · CONTINUING PROFESSIONAL DEVELOPMENT", lead="has successfully completed the workshop", cpd=True, file="PNA-Certificate-Workshop",
        sample=dict(name="Ayesha Khan", main="Advanced Manual Therapy Workshop", d1="Hyderabad  ·  24 – 25 October 2026", d2="12 contact hours", foot="Attendance and participation in the full programme were confirmed by the organisers."),
        role_right="Date of issue"),
    "course": dict(accent=NAVY, title="CERTIFICATE OF COMPLETION", kicker="PNA ACADEMIA · DPT-STYLE CURRICULUM", lead="has completed all the lectures, checks and practice of the course", cpd=False, file="PNA-Certificate-Course",
        sample=dict(name="Ayesha Khan", main="DPT-401  Musculoskeletal Physiotherapy", d1="All 40 topics completed  ·  DPT 4th Year", d2="Completed on 14 December 2026", foot="Issued by PNA Academia as proof of course completion. It is not a degree, a licence or a council registration."),
        role_right="Date of issue"),
    "challenge": dict(accent=TEAL, title="CERTIFICATE OF ACHIEVEMENT", kicker="PNA DAILY CLINICAL CHALLENGE", lead="is recognised as", cpd=False, file="PNA-Certificate-Daily-Challenge",
        sample=dict(name="Ayesha Khan", main="Champion of the Month", d1="November 2026", d2="1st place  ·  4,820 XP  ·  27-day streak", foot="Awarded for outstanding consistency and clinical reasoning in the PNA Daily Clinical Challenge."),
        role_right="Date of issue"),
    "appreciation": dict(accent=NAVY, title="CERTIFICATE OF APPRECIATION", kicker="WITH SINCERE GRATITUDE", lead="is warmly thanked for the valuable contribution as", cpd=False, file="PNA-Certificate-Appreciation",
        sample=dict(name="Dr. Sana Malik", main="Guest Speaker", d1="Advanced Manual Therapy Workshop", d2="Hyderabad  ·  24 – 25 October 2026", foot="Your time, knowledge and generosity helped our students and clinicians learn and grow."),
        role_right="Date of issue"),
}

def make(kind, path, blank):
    k = KINDS[kind]; s = k["sample"]; accent = k["accent"]
    c = canvas.Canvas(path, pagesize=(W, H)); c.setTitle("PNA Certificate — " + kind); c.setAuthor("Physio Nexus Academy")
    frame(c, accent)
    lw = 32 * mm; c.drawImage(LOGO, W / 2 - lw / 2, H - 43 * mm, lw, lw * 702 / 922, mask="auto")
    spaced(c, k["title"], W / 2, H - 56.5 * mm, "Serif-B", 29, 3.2, color=NAVY)
    spaced(c, k["kicker"], W / 2, H - 64 * mm, "Sans-B", 8.2, 2.0, color=accent)
    divider(c, H - 69.5 * mm)
    c.setFont("Serif-I", 13); c.setFillColor(MUTE); c.drawCentredString(W / 2, H - 80 * mm, "This certificate is proudly presented to")
    name = "" if blank else s["name"]
    c.setFont("Serif-BI", 40 if len(name) < 26 else 32); c.setFillColor(NAVY); c.drawCentredString(W / 2, H - 96 * mm, name)
    c.setStrokeColor(GOLD); c.setLineWidth(0.8); c.line(W / 2 - 78 * mm, H - 100 * mm, W / 2 + 78 * mm, H - 100 * mm)
    c.setFont("Serif", 12.5); c.setFillColor(INK); c.drawCentredString(W / 2, H - 109 * mm, k["lead"])
    main = "" if blank else s["main"]
    lines = wrap(main, "Serif-B", 21, 200 * mm) if main else [""]
    y = H - 121 * mm
    for ln in lines[:2]:
        c.setFont("Serif-B", 21); c.setFillColor(accent); c.drawCentredString(W / 2, y, ln); y -= 9 * mm
    if blank:
        c.setStrokeColor(accent); c.setLineWidth(0.6); c.line(W / 2 - 70 * mm, H - 122.5 * mm, W / 2 + 70 * mm, H - 122.5 * mm)
    else:
        c.setFont("Sans", 10); c.setFillColor(INK)
        c.drawCentredString(W / 2, y - 1 * mm, s["d1"]); c.drawCentredString(W / 2, y - 7 * mm, s["d2"])
        for i, ln in enumerate(wrap(s["foot"], "Serif-I", 10, 190 * mm)[:2]):
            c.setFont("Serif-I", 10); c.setFillColor(MUTE); c.drawCentredString(W / 2, y - 16 * mm - i * 4.6 * mm, ln)
    # signatures and seal
    sy = 42 * mm
    for cx, top, bot in [(58 * mm, "Dr. Sajjad Raza PT", "Founder, Physio Nexus Academy"), (W - 58 * mm, "", k["role_right"])]:
        c.setStrokeColor(NAVY); c.setLineWidth(0.7); c.line(cx - 31 * mm, sy, cx + 31 * mm, sy)
        if top:
            c.setFont("Serif-B", 11.5); c.setFillColor(NAVY); c.drawCentredString(cx, sy - 5.2 * mm, top)
            c.setFont("Sans", 8); c.setFillColor(MUTE); c.drawCentredString(cx, sy - 9.6 * mm, bot)
        else:
            c.setFont("Serif-B", 11.5); c.setFillColor(NAVY); c.drawCentredString(cx, sy - 5.2 * mm, bot)
            if not blank:
                c.setFont("Sans", 9.5); c.setFillColor(INK); c.drawCentredString(cx, sy + 2.2 * mm, "14 December 2026" if kind in ("course",) else ("30 November 2026" if kind == "challenge" else "26 October 2026"))
    seal(c, W / 2, 36 * mm, accent)
    # footer: QR, id, verify, CPD
    qr_code(c, "https://" + VERIFY, 18 * mm, 13.5 * mm, 19 * mm)
    cid = "PNA-YY-" + "_" * 16 if blank else "PNA-26-0000000000000000"
    c.setFont("Sans-B", 8.6); c.setFillColor(NAVY); c.drawString(40 * mm, 25.6 * mm, "Certificate ID: " + cid)
    c.setFont("Sans", 8); c.setFillColor(MUTE); c.drawString(40 * mm, 21.6 * mm, "Verify this certificate at " + VERIFY)
    c.drawString(40 * mm, 17.8 * mm, "Physio Nexus Academy  ·  physionexusacademy.com")
    if k["cpd"]:
        bw = 46 * mm; c.drawImage(CPD, W - 18 * mm - bw, 15.5 * mm, bw, bw * 531 / 1552, mask="auto")
    if not blank:
        c.setFont("Sans", 6.6); c.setFillColor(MUTE); c.drawCentredString(W / 2, 4.2 * mm, "Design preview with sample details. The ID shown is a placeholder and does not verify.")
    c.showPage(); c.save()

if __name__ == "__main__":
    for sub, blank in (("preview", False), ("blank", True)):
        os.makedirs(os.path.join(HERE, sub), exist_ok=True)
        for kind, k in KINDS.items():
            make(kind, os.path.join(HERE, sub, k["file"] + ("-BLANK" if blank else "") + ".pdf"), blank)
    print("done")
