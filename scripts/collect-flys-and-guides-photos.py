#!/usr/bin/env python3
"""Print a Flybrary media index of photos in the last photographed tutorial steps."""

import argparse
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

HOSTS = {"flysandguides.com", "www.flysandguides.com"}
TUTORIAL = re.compile(r"^/fly-tying/how-to-steps-(?:dry-flies|nymph-patterns|streamers|warmwater-flies)/[^/]+/?$")
STEP = re.compile(r"^step\s*(?:[#:.-]\s*)?(\d+)\b", re.IGNORECASE)
VOID = set("area base br col embed hr img input link meta param source track wbr".split())


def on_site(url):
    parsed = urlsplit(url)
    return parsed.scheme == "https" and parsed.hostname in HOSTS and not parsed.username and not parsed.password


class SiteRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not on_site(newurl):
            raise ValueError("Redirect outside Flys and Guides")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class TutorialRows(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []
        self.rows = []
        self.row_stack = []
        self.heading = None

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        classes = (attrs.get("class") or "").split()
        if "et_pb_row" in classes:
            row = {"headings": [], "images": []}
            self.rows.append(row)
            self.row_stack.append(row)
            self.stack.append((tag, "row"))
        elif tag in {"h1", "h2", "h3", "h4", "h5", "h6"} and self.row_stack:
            self.heading = []
            self.stack.append((tag, "heading"))
        elif tag not in VOID:
            self.stack.append((tag, None))
        elif tag == "img" and self.row_stack:
            self.row_stack[-1]["images"].append(attrs)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] != tag:
                continue
            for _, marker in reversed(self.stack[index:]):
                if marker == "heading":
                    self.row_stack[-1]["headings"].append(" ".join("".join(self.heading).split()))
                    self.heading = None
                elif marker == "row":
                    self.row_stack.pop()
            del self.stack[index:]
            break

    def handle_data(self, text):
        if self.heading is not None:
            self.heading.append(text)


def photo_in_row(row, source):
    photos = []
    for attrs in row["images"]:
        for key in ("data-src", "src"):
            if not attrs.get(key):
                continue
            candidate = urljoin(source, attrs[key])
            path = urlsplit(candidate).path
            if (on_site(candidate) and path.startswith("/wp-content/uploads/")
                    and re.search(r"\.(?:jpe?g|png|webp|avif)$", path, re.IGNORECASE)
                    and not re.search(r"(?:logo|divider|banner|placeholder|review-us)", path, re.IGNORECASE)):
                photos.append(candidate)
                break
    return photos[-1] if photos else None


def image_loads(url, opener):
    headers = {"User-Agent": "Mozilla/5.0", "Accept": "image/avif,image/webp,image/*,*/*;q=0.8"}
    for method in ("HEAD", "GET"):
        request = Request(url, headers=headers, method=method)
        if method == "GET":
            request.add_header("Range", "bytes=0-0")
        try:
            with opener.open(request, timeout=15) as response:
                return response.headers.get_content_type().startswith("image/")
        except HTTPError as error:
            if method == "HEAD" and error.code in (403, 405):
                continue
            return error.code not in (404, 410)
        except (URLError, TimeoutError):
            # A temporary network failure should not remove an otherwise valid catalog photo.
            return True
    return True


def last_step_photo(page, source, opener):
    steps = [(int(step[1]), index) for index, row in enumerate(page.rows)
             for heading in row["headings"] if (step := STEP.match(heading))]
    if not steps:
        return None, None, "no numbered steps identified"
    for number, index in sorted(steps, reverse=True):
        photo = photo_in_row(page.rows[index], source)
        if photo and image_loads(photo, opener):
            label = "final tying step" if number == max(step for step, _ in steps) else "last photographed tying step"
            return photo, label, None
    return None, None, "no numbered step has a working photo in its row"


def get_photo(entry):
    ident = entry["id"]
    if ident == "fg-dry-flies-brooks-midge":
        # The title says Brook Sprout Midge, but the numbered rows show an Elk Hair Caddis.
        return ident, None, "tutorial rows show a different fly"
    source = entry.get("patternUrl")
    if not source or not on_site(source) or not TUTORIAL.fullmatch(urlsplit(source).path):
        return ident, None, "no pattern-specific tutorial URL"
    opener = build_opener(SiteRedirects())
    request = Request(source, headers={"User-Agent": "FlybraryPatternIndex/1.0", "Accept": "text/html"})
    try:
        with opener.open(request, timeout=15) as response:
            final = response.url
            if not TUTORIAL.fullmatch(urlsplit(final).path):
                return ident, None, "redirected away from the tutorial"
            page = TutorialRows()
            page.feed(response.read(5_000_000).decode("utf-8", errors="replace"))
    except (HTTPError, URLError, TimeoutError, ValueError) as error:
        return ident, None, str(error)

    photo, label, error = last_step_photo(page, final, opener)
    if error:
        return ident, None, error
    return ident, {"image": photo, "imageSource": final, "imageLabel": f"Flys and Guides · {label}"}, None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, required=True, help="Catalog backup exported from Firestore")
    parser.add_argument("--output", type=Path, help="Write the generated JSON to this file")
    args = parser.parse_args()
    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    entries = [item["research"] for item in catalog["items"]
               if item["pattern"]["collection"] == "Flys and Guides" and "research" in item]
    result = {}
    with ThreadPoolExecutor(max_workers=4) as executor:
        for ident, media, error in executor.map(get_photo, entries):
            if media:
                result[ident] = media
            else:
                print(f"{ident}: {error}", file=sys.stderr)
    print(f"Matched {len(result)} of {len(entries)} entries", file=sys.stderr)
    output = json.dumps(result, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
    if args.output:
        args.output.write_text(output, encoding="utf-8")
    else:
        sys.stdout.write(output)


if __name__ == "__main__":
    main()
