import sys
lines = ["Witness statement", "Name: Bartholomew Quennell-Ashby", "Employer: Fairlight Optics Ltd", "Phone: 07700 900654", "Email: b.quennell-ashby@fairlight-optics.co.uk", "Bartholomew said the laptop was left at 22 Heron Close, Stockport SK4 3NP."]
content = "BT /F1 12 Tf 50 780 Td 16 TL " + " ".join("(%s) '" % l.replace("(", "\\(").replace(")", "\\)") for l in lines) + " ET"
objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
 "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
 "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", "<< /Length %d >>\nstream\n%s\nendstream" % (len(content), content),
 "<< /Author (Bartholomew Quennell-Ashby) /Title (Statement - Fairlight Optics) >>"]
out = b"%PDF-1.4\n"; offs = []
for i, o in enumerate(objs, 1):
    offs.append(len(out)); out += ("%d 0 obj\n%s\nendobj\n" % (i, o)).encode("latin-1")
x = len(out)
out += ("xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1)).encode() + b"".join(b"%010d 00000 n \n" % o for o in offs)
out += ("trailer\n<< /Size %d /Root 1 0 R /Info 6 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, x)).encode()
open(sys.argv[1], "wb").write(out)
