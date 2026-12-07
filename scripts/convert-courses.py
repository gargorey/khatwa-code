"""Convert the Khatwa Code course .docx files into the JSON + images used by /courses/.

Usage (from the repo root):
  python3 scripts/convert-courses.py PLAIN_DIR fundamentals=01-Programming-Fundamentals.docx fundamentals-java=01-Programming-Fundamentals-Java.docx oop=02-OOP-in-Programming.docx flutter-beginner=03-Flutter-Beginner.docx flutter-advanced=04-Flutter-Advanced.docx
Writes PLAIN_DIR/data/*.json and PLAIN_DIR/img/. Keep PLAIN_DIR outside the repo, then run encrypt-courses.py.
Needs: pip install python-docx pillow
"""
import sys, os, re, json, io, html
import docx
from docx.table import Table
from docx.text.paragraph import Paragraph
from PIL import Image

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'

CALLOUTS = {'LEARNING GOAL': 'goal', 'PRO TIP': 'tip', 'GOOD TO KNOW': 'info', 'YOUR NEXT STEP': 'next'}
LANGS = {'DART', 'JAVA', 'BASH', 'TEXT', 'YAML', 'JSON', 'SHELL', 'XML', 'KOTLIN', 'SWIFT'}


def rebrand(s):
    return s.replace('CodePath Academy', 'Khatwa Code').replace('CODEPATH ACADEMY', 'KHATWA CODE')


def run_fmt(r):
    rpr = r.find(W + 'rPr')
    bold = ital = mono = False
    if rpr is not None:
        b = rpr.find(W + 'b')
        bold = b is not None and b.get(W + 'val') not in ('0', 'false')
        i = rpr.find(W + 'i')
        ital = i is not None and i.get(W + 'val') not in ('0', 'false')
        f = rpr.find(W + 'rFonts')
        mono = f is not None and (f.get(W + 'ascii') or '') in ('Consolas', 'Courier New')
    return bold, ital, mono


def run_text(r):
    out = []
    for ch in r:
        if ch.tag == W + 't':
            out.append(ch.text or '')
        elif ch.tag == W + 'tab':
            out.append('\t')
        elif ch.tag in (W + 'br', W + 'cr'):
            out.append('\n')
    return ''.join(out)


def inline_html(p_el):
    """Paragraph element -> inline HTML with <strong>, <em>, <code>."""
    segs = []
    for r in p_el.iter(W + 'r'):
        t = run_text(r)
        if not t:
            continue
        f = run_fmt(r)
        if segs and segs[-1][0] == f:
            segs[-1][1] += t
        else:
            segs.append([f, t])
    out = []
    for (bold, ital, mono), t in segs:
        lead = t[:len(t) - len(t.lstrip(' '))]
        trail = t[len(t.rstrip(' ')):]
        core = t.strip(' ')
        if not core:
            out.append(html.escape(t))
            continue
        h = html.escape(rebrand(core) if not mono else core)
        if mono:
            h = '<code>' + h + '</code>'
        else:
            if ital:
                h = '<em>' + h + '</em>'
            if bold:
                h = '<strong>' + h + '</strong>'
        out.append(html.escape(lead) + h + html.escape(trail))
    s = ''.join(out).replace('\n', '<br>')
    s = s.replace('</code><code>', '').replace('</strong><strong>', '')
    return s.strip()


def para_text(p_el):
    return ''.join(run_text(r) for r in p_el.iter(W + 'r'))


class Converter:
    def __init__(self, path, slug, out_dir):
        self.d = docx.Document(path)
        self.slug = slug
        self.img_dir = os.path.join(out_dir, 'img', slug)
        os.makedirs(self.img_dir, exist_ok=True)
        self.img_n = 0
        self.numfmt = self._numfmts()

    def _numfmts(self):
        res = {}
        try:
            numbering = self.d.part.numbering_part.element
        except Exception:
            return res
        absfmt = {}
        for an in numbering.findall(W + 'abstractNum'):
            lvl = an.find(W + 'lvl')
            fmt = lvl.find(W + 'numFmt') if lvl is not None else None
            absfmt[an.get(W + 'abstractNumId')] = fmt.get(W + 'val') if fmt is not None else 'bullet'
        for n in numbering.findall(W + 'num'):
            a = n.find(W + 'abstractNumId')
            res[n.get(W + 'numId')] = absfmt.get(a.get(W + 'val'), 'bullet')
        return res

    def list_kind(self, p_el):
        num = p_el.find(f'{W}pPr/{W}numPr/{W}numId')
        if num is None:
            return None
        return 'ol' if self.numfmt.get(num.get(W + 'val'), 'bullet') != 'bullet' else 'ul'

    def save_image(self, p_el):
        blip = p_el.find('.//' + A + 'blip')
        if blip is None:
            return None
        rid = blip.get(R + 'embed')
        part = self.d.part.related_parts[rid]
        im = Image.open(io.BytesIO(part.blob))
        if im.mode not in ('RGB', 'RGBA'):
            im = im.convert('RGBA')
        maxw = 1400
        if im.width > maxw:
            im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
        self.img_n += 1
        name = f'{self.img_n:02d}.webp'
        im.save(os.path.join(self.img_dir, name), 'WEBP', quality=86, method=6)
        return {'src': f'img/{self.slug}/{name}', 'w': im.width, 'h': im.height}

    # ---- table classification -------------------------------------------------
    def table_block(self, t):
        rows, cols = len(t.rows), len(t.columns)
        c0 = t.cell(0, 0)
        first = c0.paragraphs[0].text.strip() if c0.paragraphs else ''
        if rows == 1 and cols == 1:
            paras = c0.paragraphs
            if first in CALLOUTS:
                body = [inline_html(p._p) for p in paras[1:] if p.text.strip()]
                return {'t': 'callout', 'kind': CALLOUTS[first], 'html': '<br>'.join(body)}
            m = re.match(r'^(.*?)\s*·\s*([A-Z]+)$', first)
            lang = None
            if m:
                title, lang = m.group(1).strip(), m.group(2)
            elif first in LANGS:
                title, lang = '', first
            if lang:
                lines = [para_text(p._p) for p in paras[1:]]
                while lines and not lines[-1].strip():
                    lines.pop()
                return {'t': 'code', 'lang': lang.lower(), 'title': title, 'code': '\n'.join(lines)}
            if first.startswith('Ready to start'):
                return None  # old CTA, replaced by the site's own footer
            return {'t': 'note', 'html': '<br>'.join(inline_html(p._p) for p in paras if p.text.strip())}
        if rows == 1 and cols == 3:  # "Who is it for / What you need"
            cards = []
            for ci in (0, 2):
                cell = t.cell(0, ci)
                ps = [p for p in cell.paragraphs if p.text.strip()]
                if not ps:
                    continue
                cards.append({'title': ps[0].text.strip(), 'items': [inline_html(p._p) for p in ps[1:]]})
            return {'t': 'cards', 'cards': cards}
        # data tables
        data = []
        for r in t.rows:
            data.append([' '.join(inline_html(p._p) for p in c.paragraphs if p.text.strip()) for c in r.cells])
        header_bold = all(c.paragraphs and c.paragraphs[0].runs and all(
            run_fmt(rr)[0] for rr in c.paragraphs[0]._p.iter(W + 'r') if run_text(rr).strip()) for c in t.rows[0].cells)
        if cols == 2 and not (header_bold and rows > 1 and data[0][0] and 'strong' in data[0][0] and 'strong' in data[0][1]):
            return {'t': 'terms', 'items': [{'k': a, 'v': b} for a, b in data]}
        strip = lambda s: re.sub(r'</?strong>', '', s)
        return {'t': 'table', 'head': [strip(x) for x in data[0]], 'rows': data[1:]}

    # ---- main walk -------------------------------------------------------------
    def convert(self):
        d = self.d
        body = list(d.element.body.iterchildren())
        course = {'slug': self.slug, 'intro': [], 'modules': [], 'project': None}
        target = course['intro']
        cur_list = None
        pending_img = None
        roadmap = None
        stage = 'cover'

        def flush_list():
            nonlocal cur_list
            cur_list = None

        for el in body:
            tag = el.tag.split('}')[1]
            if tag == 'tbl':
                t = Table(el, d)
                rows, cols = len(t.rows), len(t.columns)
                first = t.cell(0, 0).paragraphs[0].text.strip() if t.cell(0, 0).paragraphs else ''
                flush_list()
                pending_img = None
                if stage == 'cover' and rows == 1 and cols == 1 and 'ACADEMY' in first:
                    ps = [p.text.strip() for p in t.cell(0, 0).paragraphs if p.text.strip()]
                    # ['CODEPATH ACADEMY', 'Learn • Practice • Build', 'BEGINNER LEVEL مبتدئ', title, subtitle, edition]
                    course['levelLabel'] = re.sub(r'\s+', ' ', ps[2])
                    course['title'] = ps[3]
                    course['subtitle'] = ps[4] if len(ps) > 4 else ''
                    course['edition'] = ps[5] if len(ps) > 5 else ''
                    continue
                if stage == 'cover' and rows == 1 and cols == 4:
                    course['stats'] = [[c.paragraphs[0].text.strip(), ' '.join(p.text.strip() for p in c.paragraphs[1:] if p.text.strip())] for c in t.rows[0].cells]
                    continue
                if rows == 1 and cols == 2 and first == 'MODULE':
                    num = t.cell(0, 0).paragraphs[1].text.strip()
                    ps = [p.text.strip() for p in t.cell(0, 1).paragraphs if p.text.strip()]
                    mod = {'num': num, 'title': ps[0], 'meta': ps[1] if len(ps) > 1 else '', 'blocks': []}
                    course['modules'].append(mod)
                    target = mod['blocks']
                    stage = 'module'
                    continue
                if first == '#' and cols == 4:
                    roadmap = [[c.text.strip() for c in r.cells] for r in t.rows[1:]]
                    continue
                blk = self.table_block(t)
                if blk:
                    if blk['t'] == 'callout' and blk['kind'] == 'goal' and stage == 'module':
                        course['modules'][-1]['goal'] = blk['html']
                    elif blk['t'] == 'callout' and blk['kind'] == 'next':
                        course['next'] = blk['html']
                    else:
                        target.append(blk)
                continue

            if tag != 'p':
                continue
            p = Paragraph(el, d)
            style = p.style.name if p.style is not None else ''
            text = p.text.strip()
            has_img = el.find('.//' + A + 'blip') is not None
            if stage == 'cover':
                if style == 'Heading 1':
                    stage = 'intro'
                else:
                    continue
            if has_img:
                flush_list()
                img = self.save_image(el)
                if img:
                    target.append({'t': 'img', **img, 'cap': ''})
                    pending_img = target[-1]
                continue
            if not text:
                if cur_list is not None:
                    flush_list()
                continue
            if pending_img is not None and not style.startswith('Heading') and not self.list_kind(el):
                pending_img['cap'] = inline_html(el)
                pending_img = None
                continue
            pending_img = None
            if style == 'Heading 1':
                flush_list()
                if text.lower().startswith('final project'):
                    proj = {'title': text.split(':', 1)[-1].strip(), 'blocks': []}
                    course['project'] = proj
                    target = proj['blocks']
                    stage = 'project'
                    continue
                if stage == 'intro' and text == 'About this course':
                    continue
                target.append({'t': 'h2', 'text': text})
                continue
            if style.startswith('Heading'):
                flush_list()
                level = 'h3' if style == 'Heading 2' else 'h4'
                if stage == 'intro':
                    level = 'h3'
                if stage == 'intro' and text == 'Course roadmap':
                    target.append({'t': 'roadmap'})
                    continue
                target.append({'t': level, 'text': text})
                continue
            kind = self.list_kind(el)
            if kind:
                if cur_list is None or cur_list['kind'] != kind:
                    cur_list = {'t': 'list', 'kind': kind, 'items': []}
                    target.append(cur_list)
                cur_list['items'].append(inline_html(el))
                continue
            flush_list()
            target.append({'t': 'p', 'html': inline_html(el)})

        # Drop the paragraph right after the roadmap heading ("Eight short modules...") is fine to keep.
        if roadmap:
            for m, r in zip(course['modules'], roadmap):
                m['summary'] = r[2]
                m['session'] = r[3]
        # Instructor block lines sneak in before "About this course" only in cover stage, so nothing to strip.
        return course


def main():
    out = sys.argv[1]
    os.makedirs(os.path.join(out, 'data'), exist_ok=True)
    catalog = []
    for arg in sys.argv[2:]:
        slug, path = arg.split('=', 1)
        c = Converter(path, slug, out).convert()
        with open(os.path.join(out, 'data', slug + '.json'), 'w', encoding='utf-8') as f:
            json.dump(c, f, ensure_ascii=False, separators=(',', ':'))
        catalog.append({k: c.get(k) for k in ('slug', 'title', 'subtitle', 'levelLabel', 'stats', 'edition')} |
                       {'modules': [{'num': m['num'], 'title': m['title']} for m in c['modules']],
                        'project': c['project']['title'] if c['project'] else None})
        print(slug, len(c['modules']), 'modules', sum(len(m['blocks']) for m in c['modules']), 'blocks')
    with open(os.path.join(out, 'data', 'catalog.json'), 'w', encoding='utf-8') as f:
        json.dump(catalog, f, ensure_ascii=False, indent=1)


main()
