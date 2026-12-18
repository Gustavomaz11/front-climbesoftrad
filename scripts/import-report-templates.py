"""Generate the text catalog with python scripts/import-report-templates.py PHRASE.docx."""

import json
from pathlib import Path
import re
import sys
import unicodedata
from xml.etree import ElementTree
from zipfile import ZipFile

OUTPUT = Path(__file__).resolve().parents[1] / 'src/project/features/reports/templates/catalog.json'
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'

# These shortcuts in the mammography section contain individual phrases without an exam heading.
PHRASES = {
    'nodmm': 'Nódulo oval',
    'asmm': 'Assimetria',
    'asfmm': 'Assimetria focal',
    'nodb0': 'Nódulo · BI-RADS 0',
    'asb0': 'Assimetria · BI-RADS 0',
    'asfb0': 'Assimetria focal · BI-RADS 0',
    'darq': 'Distorções arquiteturais',
    'brdisc': 'Discordância entre categorias BI-RADS',
    'brdiscobs': 'Observação sobre discordância BI-RADS',
    'paresprevios': 'Comparação com exames anteriores',
}

# Keep the appended study aids, figure legends and reference tables out of patient reports.
APPENDIX = {
    'RXIDADEM': '-----', 'RXIDADEF': '-----', 'USABTPED': '-----', 'USRVPED': '-----',
    'RXTRANSITOD': 'https://radiologykey.com', 'RMPUNHOE': 'Complexo da fibrocartilagem triangular:',
    'USDCV': 'Diretriz brasileira de atualização', 'RMDEFECO': 'Linhas:',
    'RMMAST': 'Segmento intracraniano (cisternal)', 'RMHIPOFISE': '*Altura hipofisária esperada',
    'TCTORCAOFPED': 'Anteversão femoral média ao longo', 'USDNASAL': 'Medição pré-operatória',
    'USCALOTA': 'LEGENDA:', 'USPUNHODA': 'COMPARTIMENTOS', 'USPUNHOEA': 'COMPARTIMENTOS',
    'RMDESF': 'Desfiladeiro Torácico',
}


def paragraph(element):
    parts = {W + 'br': '\n', W + 'tab': '    '}
    text = ''.join((node.text or '') if node.tag == W + 't' else parts.get(node.tag, '')
                   for node in element.iter())
    return unicodedata.normalize('NFC', text.replace('\xa0', ' '))


def lines(body):
    for node in body:
        if node.tag == W + 'p':
            yield from paragraph(node).split('\n')
        elif node.tag == W + 'tbl':
            # The report editor supports text and line breaks. Keep cells on their row.
            for row in node.findall(W + 'tr'):
                yield ' | '.join(paragraph(cell).strip() or '_' for cell in row.findall(W + 'tc'))


def modality(code):
    if code.startswith('RX'):
        return 'RX'
    if code.startswith(('TC', 'ANGIOTC', 'COV')):
        return 'TC'
    if code.upper().startswith(('RM', 'ANGIORM', 'ARTRORM')):
        return 'RM'
    if code.startswith('US'):
        return 'US'
    if code in PHRASES or code.startswith(('MMG', 'MAG', 'COMP')):
        return 'MG'
    raise ValueError(f'Unrecognized exam code {code}')


def read_catalog(path):
    with ZipFile(path) as source:
        body = ElementTree.fromstring(source.read('word/document.xml')).find(W + 'body')
    entries = {}
    code = None
    for line in lines(body):
        line = line.strip()
        # TCTAGTU has only a closing delimiter.
        marker = re.fullmatch(r'(?:#####)?(\w+)#####', line)
        if marker:
            code = marker[1]
            if code in entries:
                raise ValueError(f'Duplicate exam code {code}')
            entries[code] = []
        elif code:
            # The renal Doppler title starts a new exam but has no shortcut of its own.
            if code == 'USDCV' and line == 'ULTRASSONOGRAFIA COM DOPPLER DA AORTA E DAS ARTÉRIAS RENAIS':
                code = 'USDAORTAAR'
                entries[code] = []
            entries[code].append(line)

    for code, content in entries.items():
        if code in APPENDIX:
            content = content[:next(i for i, line in enumerate(content) if line.startswith(APPENDIX[code]))]
        text = '\n'.join(line for line in content if not line.startswith(('http://', 'https://'))).strip()
        if text == code:  # COMPMAGB1 contains only its own shortcut.
            continue
        paragraphs = re.split(r'\n{2,}', text)
        if not text or (code not in PHRASES and '\n' not in text):
            raise ValueError(f'Incomplete exam {code}')
        entry = {'code': code, 'modality': modality(code), 'paragraphs': paragraphs}
        if code in PHRASES:
            entry['phraseTitle'] = PHRASES[code]
        yield entry


if __name__ == '__main__':
    catalog = list(read_catalog(sys.argv[1]))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')
    print(f'{len(catalog)} entries written to {OUTPUT.name}')
