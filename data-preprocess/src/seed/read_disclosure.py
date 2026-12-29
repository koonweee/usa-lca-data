"""Stream the first DOL disclosure worksheet, retaining only Singapore cases.

The standard-library reader checks the visa cell on every row before parsing
the full row. Reject unexpected layouts rather than publishing partial data.
"""
import datetime
import hashlib
import json
import re
import sys
import zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET

FIELDS = set("""
CASE_NUMBER CASE_STATUS VISA_CLASS RECEIVED_DATE DECISION_DATE ORIGINAL_CERT_DATE
JOB_TITLE SOC_CODE SOC_TITLE FULL_TIME_POSITION BEGIN_DATE TOTAL_WORKER_POSITIONS
NEW_EMPLOYMENT CONTINUED_EMPLOYMENT CHANGE_PREVIOUS_EMPLOYMENT
NEW_CONCURRENT_EMPLOYMENT CHANGE_EMPLOYER AMENDED_PETITION
WAGE_RATE_OF_PAY_FROM WAGE_RATE_OF_PAY_TO WAGE_UNIT_OF_PAY PREVAILING_WAGE PW_UNIT_OF_PAY
WORKSITE_CITY WORKSITE_STATE WORKSITE_POSTAL_CODE EMPLOYER_NAME EMPLOYER_CITY
EMPLOYER_STATE EMPLOYER_POSTAL_CODE NAICS_CODE
""".split())


def rows(sheet):
    tail = b""
    namespaces = None
    while chunk := sheet.read(1024 * 1024):
        *chunks, tail = (tail + chunk).split(b"</row>")
        for part in chunks:
            start = part.index(b"<row ")
            if namespaces is None:
                namespaces = b" ".join(re.findall(rb'xmlns:[\w]+="[^"]+"', part[:start]))
            yield b"<row " + namespaces + part[start+4:] + b"</row>"
        if len(tail) > 32 * 1024 * 1024:
            raise ValueError("Unexpected worksheet layout")
    if b"</worksheet>" not in tail or b"<row " in re.sub(rb"<row [^>]+/>", b"", tail):
        raise ValueError("Missing worksheet end")


def extract(path):
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    with zipfile.ZipFile(path) as book:
        if re.search(rb'date1904="(1|true)"', book.read("xl/workbook.xml")):
            raise ValueError("Unsupported worksheet date epoch")
        strings = []
        with book.open("xl/sharedStrings.xml") as shared:
            for _, node in ET.iterparse(shared):
                if node.tag.endswith("}si"):
                    strings.append("".join(n.text or "" for n in node.iter() if n.tag.endswith("}t")))
                    node.clear()

        def cells(row):
            for cell in row.findall("c"):
                col = re.match("[A-Z]+", cell.attrib["r"])[0]
                text = cell.findtext("v")
                if cell.get("t") == "inlineStr":
                    text = "".join(cell.find("is").itertext())
                if text:
                    value = strings[int(text)] if cell.get("t") == "s" else text
                    if value.strip():
                        yield col, value.strip()

        records = []
        counts = Counter()
        with book.open("xl/worksheets/sheet1.xml") as sheet:
            data = rows(sheet)
            headers = dict(cells(ET.fromstring(next(data))))
            missing = {"VISA_CLASS", "CASE_NUMBER", "DECISION_DATE", "EMPLOYER_NAME",
                       "RECEIVED_DATE", "WAGE_RATE_OF_PAY_FROM"} - set(headers.values())
            if missing:
                raise ValueError(f"Missing columns {missing}")
            visa = next(col for col, field in headers.items() if field == "VISA_CLASS")
            pattern = re.compile(rb'<c r="' + visa.encode() + rb'\d+"[^>]* t="s"[^>]*><v>(\d+)</v>')
            for raw in data:
                match = pattern.search(raw)
                if match:
                    value = strings[int(match[1])].strip()
                else:
                    values = dict(cells(ET.fromstring(raw)))
                    if not values:  # trailing formatted rows
                        continue
                    value = values.get(visa)
                    if not value:
                        raise ValueError(f"Missing visa class after row {sum(counts.values())+1}, columns {list(values)}")
                counts[value] += 1
                if value != "H-1B1 Singapore":
                    continue
                row = ET.fromstring(raw)
                values = {}
                for col, text in cells(row):
                    field = headers.get(col)
                    if field not in FIELDS:
                        continue
                    if field.endswith("_DATE") and re.fullmatch(r"\d+(\.\d+)?", text):
                        text = (datetime.date(1899, 12, 30) + datetime.timedelta(days=int(float(text)))).isoformat()
                    values[field] = text
                if values.get("VISA_CLASS") != value:
                    raise ValueError("Visa cell mismatch")
                records.append({"row": int(row.attrib["r"]), "values": values})
        if not records:
            raise ValueError("No Singapore cases. Check worksheet and classification before publishing.")
        return dict(checksum=digest.hexdigest(), counts=counts, records=records)


if __name__ == "__main__":
    json.dump(extract(Path(sys.argv[1])), sys.stdout, allow_nan=False)
