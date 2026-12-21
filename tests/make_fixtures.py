# Builds synthetic test files full of fake personal data in awkward places.
import zipfile, os, sys
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
CT = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
def z(path, files):
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as zf:
        for n, d in files.items(): zf.writestr(n, d)

W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"'
core = CT + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Audit report for Quillfeather Ltd</dc:title><dc:creator>Benedikt Zawadzki</dc:creator><cp:lastModifiedBy>Ngozi Okonkwo-Barnes</cp:lastModifiedBy><cp:keywords>Quillfeather; audit</cp:keywords></cp:coreProperties>'
app = CT + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Company>Quillfeather Ltd</Company><Manager>Benedikt Zawadzki</Manager></Properties>'
docx = {
 '[Content_Types].xml': CT + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 '_rels/.rels': CT + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
 'word/_rels/document.xml.rels': CT + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="mailto:benedikt.zawadzki@quillfeather.co.uk" TargetMode="External"/><Relationship Id="rId6" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/attachedTemplate" Target="file:///C:\\Users\\bzawadzki\\AppData\\Roaming\\Microsoft\\Templates\\Normal.dotm" TargetMode="External"/></Relationships>',
 'word/document.xml': CT + f'<w:document {W}><w:body>'
   '<w:p><w:r><w:t>Prepared by: Benedikt Zawadzki</w:t></w:r></w:p>'
   # name split across formatting runs
   '<w:p><w:r><w:t xml:space="preserve">Interview with </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>Ngo</w:t></w:r><w:r><w:t>zi Okonkwo-Barnes</w:t></w:r><w:r><w:t xml:space="preserve"> of Quillfeather Ltd on 3 March.</w:t></w:r></w:p>'
   # tracked change deletion and insertion with author
   '<w:p><w:del w:id="1" w:author="Ngozi Okonkwo-Barnes" w:date="2026-01-01T00:00:00Z"><w:r><w:delText>Old contact: Thaddeus Vowles, 07700 900456</w:delText></w:r></w:del><w:ins w:id="2" w:author="Benedikt Zawadzki" w:date="2026-01-01T00:00:00Z"><w:r><w:t>Contact the DPO.</w:t></w:r></w:ins></w:p>'
   '<w:p><w:hyperlink r:id="rId5"><w:r><w:t>Email Benedikt</w:t></w:r></w:hyperlink><w:r><w:t xml:space="preserve"> or call +44 161 496 0123. Zawadzki’s office is at 14 Larkspur Road, Altrincham, WA14 2QX.</w:t></w:r></w:p>'
   '<w:p><w:r><w:t>Image:</w:t></w:r><w:r><w:drawing><wp:inline><wp:docPr id="1" name="thaddeus-vowles-headshot.png" descr="Photo of Thaddeus Vowles at Quillfeather"/></wp:inline></w:drawing></w:r></w:p>'
   '<w:p><w:commentRangeStart w:id="0"/><w:r><w:t>Risk owner: Ngozi.</w:t></w:r><w:commentRangeEnd w:id="0"/></w:p>'
   '<w:p><w:r><w:instrText xml:space="preserve"> HYPERLINK "mailto:thaddeus@vowles-family.net" </w:instrText></w:r></w:p>'
   '<w:sectPr><w:headerReference w:type="default" r:id="rId7"/></w:sectPr></w:body></w:document>',
 'word/header1.xml': CT + f'<w:hdr {W}><w:p><w:r><w:t>Quillfeather Ltd – Confidential – prepared for B. Zawadzki</w:t></w:r></w:p></w:hdr>',
 'word/footer1.xml': CT + f'<w:ftr {W}><w:p><w:r><w:t>QUILLFEATHER LTD · Company number: 09876543</w:t></w:r></w:p></w:ftr>',
 'word/comments.xml': CT + f'<w:comments {W}><w:comment w:id="0" w:author="Thaddeus Vowles" w:initials="TV"><w:p><w:r><w:t>Ngozi, can you check this with Ermintrude at Pellucid Systems?</w:t></w:r></w:p></w:comment></w:comments>',
 'word/people.xml': CT + '<w15:people xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml"><w15:person w15:author="Thaddeus Vowles"><w15:presenceInfo w15:providerId="AD" w15:userId="thaddeus.vowles@quillfeather.co.uk"/></w15:person></w15:people>',
 'docProps/core.xml': core, 'docProps/app.xml': app,
 'docProps/thumbnail.jpeg': b'\xff\xd8\xff\xe0FAKEJPEG-with-visible-page',
 'word/media/image1.png': b'\x89PNG\r\n\x1a\nFAKE',
}
z(f'{out}/Interview notes - Ngozi Okonkwo-Barnes.docx', docx)

S = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
strings = ['First name', 'Last name', 'Email', 'Company', 'Phone', 'Wilhelmina', 'Strathearn', 'w.strathearn@ostrava-freight.com', 'Ostrava Freight', 'Cosimo', 'Dellacroce', 'cosimo.d@gmail.com', 'Brindlecombe & Daughters']
ss = ''.join(f'<si><t>{s.replace("&","&amp;")}</t></si>' for s in strings)
xlsx = {
 '[Content_Types].xml': CT + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>',
 '_rels/.rels': CT + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/_rels/workbook.xml.rels': CT + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>',
 'xl/workbook.xml': CT + f'<workbook {S}><sheets><sheet name="Ostrava Freight" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="Contacts">\'Ostrava Freight\'!$A$1:$E$3</definedName></definedNames></workbook>',
 'xl/sharedStrings.xml': CT + f'<sst {S} count="{len(strings)}" uniqueCount="{len(strings)}">{ss}</sst>',
 'xl/worksheets/sheet1.xml': CT + f'<worksheet {S}><sheetData>'
   '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1" t="s"><v>4</v></c></row>'
   '<row r="2"><c r="A2" t="s"><v>5</v></c><c r="B2" t="s"><v>6</v></c><c r="C2" t="s"><v>7</v></c><c r="D2" t="s"><v>8</v></c><c r="E2"><v>7700900789</v></c></row>'
   '<row r="3"><c r="A3" t="s"><v>9</v></c><c r="B3" t="s"><v>10</v></c><c r="C3" t="s"><v>11</v></c><c r="D3" t="s"><v>12</v></c><c r="E3" t="inlineStr"><is><t>07700 900321</t></is></c></row>'
   '<row r="4"><c r="A4" t="str"><f>CONCATENATE("Owner: ","Wilhelmina")</f><v>Owner: Wilhelmina</v></c></row>'
   '</sheetData><headerFooter><oddHeader>&amp;LOstrava Freight confidential</oddHeader></headerFooter></worksheet>',
 'xl/comments1.xml': CT + f'<comments {S}><authors><author>Cosimo Dellacroce</author></authors><commentList><comment ref="B2" authorId="0"><text><r><t>Check with Wilhelmina</t></r></text></comment></commentList></comments>',
 'xl/persons/person.xml': CT + '<personList xmlns="http://schemas.microsoft.com/office/spreadsheetml/2018/threadedcomments"><person displayName="Cosimo Dellacroce" id="{1}" userId="cosimo.d@gmail.com" providerId="None"/></personList>',
 'xl/pivotCache/pivotCacheDefinition1.xml': CT + f'<pivotCacheDefinition {S}><cacheSource type="worksheet"><worksheetSource ref="A1:E3" sheet="Ostrava Freight"/></cacheSource><cacheFields><cacheField name="Company"><sharedItems><s v="Ostrava Freight"/><s v="Brindlecombe &amp; Daughters"/></sharedItems></cacheField></cacheFields></pivotCacheDefinition>',
 'docProps/core.xml': core.replace('Quillfeather Ltd', 'Ostrava Freight'),
}
z(f'{out}/Supplier contacts.xlsx', xlsx)

P = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
pptx = {
 '[Content_Types].xml': CT + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/></Types>',
 'ppt/presentation.xml': CT + f'<p:presentation {P}/>',
 'ppt/slides/slide1.xml': CT + f'<p:sld {P}><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="Title" descr="Logo of Marchetti Biscuits"/></p:nvSpPr><p:txBody><a:p><a:r><a:t>Management review – Marchetti </a:t></a:r><a:r><a:rPr b="1"/><a:t>Biscuits</a:t></a:r><a:r><a:t> Ltd</a:t></a:r></a:p><a:p><a:r><a:t>CEO: Leocadia Fenwright-Oyelaran</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>',
 'ppt/notesSlides/notesSlide1.xml': CT + f'<p:notes {P}><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Remind Leocadia about the ICO complaint from Mr Pemberton-Haigh.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:notes>',
 'ppt/commentAuthors.xml': CT + f'<p:cmAuthorLst {P}><p:cmAuthor id="0" name="Leocadia Fenwright-Oyelaran" initials="LF" lastIdx="1" clrIdx="0"/></p:cmAuthorLst>',
 'ppt/comments/comment1.xml': CT + f'<p:cmLst {P}><p:cm authorId="0"><p:text>Ask Marchetti finance about this.</p:text></p:cm></p:cmLst>',
}
z(f'{out}/MR deck.pptx', pptx)

eml = ('Received: from mail.quillfeather.co.uk (mail.quillfeather.co.uk [203.0.113.45]) by mx.example.net\r\n'
 'Message-ID: <abc123@quillfeather.co.uk>\r\n'
 'From: =?UTF-8?Q?Ren=C3=A9e_Haverstock?= <renee.haverstock@quillfeather.co.uk>\r\n'
 'To: "Benedikt Zawadzki" <b.zawadzki@quillfeather.co.uk>\r\n'
 'Subject: DSAR for Mr Ignatius Bellweather\r\nDate: Mon, 3 Nov 2026 10:00:00 +0000\r\n'
 'MIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="XYZ"\r\n\r\n'
 '--XYZ\r\nContent-Type: multipart/alternative; boundary="ALT"\r\n\r\n'
 '--ALT\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n'
 'Hi Benedikt,=0A=0AIgnatius Bellweather (DOB 14/02/1981, NI AB 12 34 56 C) asked for his data. His address is Flat 2, 7 Corris=\r\nton Mews, Bolton BL1 4QR.=0A=0AThanks,=0ARen=C3=A9e=0A\r\n'
 '--ALT\r\nContent-Type: text/html; charset=utf-8\r\n\r\n'
 '<html><body><p>Hi <b>Benedikt</b>,</p><p>Ignatius <i>Bellweather</i> asked for his data. <a href="mailto:ignatius.b@hotmail.com">Email him</a></p><img src="https://track.example.org/open?u=renee.haverstock@quillfeather.co.uk"></body></html>\r\n'
 '--ALT--\r\n'
 '--XYZ\r\nContent-Type: application/pdf; name="Bellweather passport.pdf"\r\nContent-Disposition: attachment; filename="Bellweather passport.pdf"\r\nContent-Transfer-Encoding: base64\r\n\r\nJVBERi0xLjQK\r\n--XYZ--\r\n')
open(f'{out}/DSAR request.eml', 'w', newline='').write(eml)

open(f'{out}/staff.csv', 'w').write('Forename,Surname,Department,Manager\nOsvaldo,Krzeminski,Finance,Philippa Tremlow\nAoife,Ní Bhriain,IT,Philippa Tremlow\nJo,Lee,Ops,Mark Green\n')
open(f'{out}/page.html', 'w').write('<html><head><title>Team – Pellucid Systems</title><meta name="author" content="Ermintrude Hallsworth"></head><body><h1>Meet <span>Ermintrude</span> Hallsworth</h1><p>Reach her at <a href="https://pellucid-systems.io/team/ermintrude-hallsworth">her page</a> or ermintrude@pellucid-systems.io.</p><script>var user="ehallsworth";</script></body></html>')
print('ok')
