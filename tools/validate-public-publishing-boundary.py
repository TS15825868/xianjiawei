#!/usr/bin/env python3
"""The public site is an archive, not the source for private publishing work."""
import json
from html.parser import HTMLParser
from pathlib import Path

from current_product_authority import current_public_ids, current_media_ids

ROOT = Path(__file__).resolve().parents[1]
ERP = 'https://xianjiawei-internal.tung314069.workers.dev/publishing.html'

class ExportPage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.robots = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        assert tag not in {'script', 'iframe', 'form', 'object', 'embed', 'base'}, f'Unexpected exporter element: {tag}'
        assert not any(x.startswith('on') for x in attrs), 'Exporter must be static'
        if tag == 'a':
            self.links.append(attrs.get('href'))
        if tag == 'meta':
            assert 'http-equiv' not in attrs, 'Exporter must not redirect automatically'
            if attrs.get('name') == 'robots':
                self.robots.update(attrs.get('content', '').split(','))

def check_archive(data):
    posts = data['posts']
    ids = [p.get('id') for p in posts]
    assert ids and all(ids) and len(ids) == len(set(ids)), 'Missing or duplicate published record'
    assert len(posts) == data['counts']['total'] == data['counts']['published_locked']
    assert data['counts']['pending_review'] == 0
    assert data['privacy'] == 'published-and-locked-only'
    for p in posts:
        assert p['status'] == 'published', 'An unpublished record is externally accessible'
        assert p['prevent_republish'] is True and p['do_not_republish'] is True
        assert p['publish_allowed'] is False and p['schedule_enabled'] is False

def main():
    archive = json.loads((ROOT / 'content/public-post-library.json').read_text())
    check_archive(archive)
    synthetic = dict(archive, posts=[dict(x, status='pending_review') for x in archive['posts']])
    try:
        check_archive(synthetic)
    except AssertionError:
        pass
    else:
        raise AssertionError('Privacy gate failed to reject an injected draft')
    auth = archive['productAuthority']
    assert auth['textAuthority'] == 'public-product-master.json'
    assert auth['knowledgeProducts'] == len(current_public_ids(ROOT))
    assert auth['approvedMediaProducts'] == len(current_media_ids(ROOT))
    assert auth['drink30Usage'] == '每日 1–2 罐' and auth['drink180Usage'] == '每日一包'
    parser = ExportPage()
    page = (ROOT / 'post-bank-export.html').read_text()
    parser.feed(page)
    assert parser.links == ['index.html', ERP]
    assert {'noindex', 'nofollow'} <= parser.robots
    assert not any(marker in page for marker in ('postMessage', 'public-post-library', 'xjw-post-bank-export-v1'))
    js = (ROOT / 'publishing-center-data-v18-content-media-match.js').read_text()
    assert 'WEATHER_COPY' not in js and 'weatherCopy:' not in js and 'WEATHER_REQUIRED' in js
    assert 'weather_review_required:true' in js and 'publish_allowed:false' in js
    print(f'PASS public publishing boundary: {len(archive["posts"])} published locked; zero drafts; static ERP handoff; injected draft rejected')

if __name__ == '__main__':
    main()
