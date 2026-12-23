"""Check local page references and the published site's embedded client data.

Run against the source tree, or against a Pages build:
    python3 tests/site_integrity_test.py
    python3 tests/site_integrity_test.py --site-dir _site --base-path /eleven-doc/
"""

import argparse
from html.parser import HTMLParser
import json
import math
from pathlib import Path
import re
from urllib.parse import unquote, urljoin, urlsplit


ROOT = Path(__file__).resolve().parents[1]
PROJECTS = ("bing-app", "copilot-mac", "copilot-macos-ui-kit", "competitor-research", "delysium", "digital-china", "deep-blue", "bard-ai")
PROJECT_CARD_IDS = {"project-bing-app", "project-copilot-mac", "project-copilot-macos-ui-kit", "product-01", "product-02", "product-03", "product-04"}
FLIGHT_PUSH = re.compile(r"^\s*self\.__next_f\.push\((.*)\)\s*;?\s*$", re.S)
CSS_URL = re.compile(r"url\(\s*(?:'([^']*)'|\"([^\"]*)\"|([^)]*))\s*\)", re.I)


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.references = []
        self.canonicals = []
        self.scripts = []
        self.script = None
        self.script_type = None
        self.structured_scripts = []
        self.card_order = []
        self.card_numbers = {}
        self.card_id = None
        self.card_tag = None
        self.card_depth = 0
        self.card_number_active = False

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        if attributes.get("id") in PROJECT_CARD_IDS:
            self.card_id = attributes["id"]
            self.card_tag = tag
            self.card_depth = 1
            self.card_order.append(self.card_id)
            self.card_numbers[self.card_id] = ""
        elif self.card_id and tag == self.card_tag:
            self.card_depth += 1
        if tag == "span" and self.card_id and "pnum" in attributes.get("class", "").split():
            self.card_number_active = True
        for key in ("src", "href"):
            if attributes.get(key):
                self.references.append((f"{tag}[{key}]", attributes[key]))
        if tag == "link" and "canonical" in attributes.get("rel", "").split():
            self.canonicals.append(attributes.get("href"))
        if tag == "script":
            self.script = []
            self.script_type = attributes.get("type")

    def handle_data(self, data):
        if self.card_number_active and self.card_id:
            self.card_numbers[self.card_id] += data
        if self.script is not None:
            self.script.append(data)

    def handle_endtag(self, tag):
        if tag == "span":
            self.card_number_active = False
        if self.card_id and tag == self.card_tag:
            self.card_depth -= 1
            if not self.card_depth:
                self.card_id = None
        if tag == "script" and self.script is not None:
            content = "".join(self.script)
            self.scripts.append(content)
            if self.script_type == "application/ld+json":
                self.structured_scripts.append(content)
            self.script = None


class IntegrityCheck:
    def __init__(self, site_dir, base_path):
        self.site = site_dir.resolve()
        self.base = base_path
        self.errors = []
        self.counts = {"references": 0, "manifests": 0, "imports": 0, "text_records": 0}

    def require(self, condition, message):
        if not condition:
            self.errors.append(message)
        return condition

    def reference(self, value, document_path, context):
        if not isinstance(value, str) or not value or value.startswith(("#", "$")):
            return
        parts = urlsplit(value)
        if parts.scheme or parts.netloc:
            return
        absolute_path = unquote(urlsplit(urljoin(document_path, value)).path)
        if not self.require(absolute_path.startswith(self.base), f"{context}: URL escapes base path: {value}"):
            return
        relative = absolute_path[len(self.base):]
        target = (self.site / relative).resolve()
        if not self.require(target.is_relative_to(self.site), f"{context}: URL escapes site directory: {value}"):
            return
        if target.is_dir():
            target = target / "index.html"
        self.counts["references"] += 1
        self.require(target.is_file(), f"{context}: missing file for {value}")

    def flight_value(self, value, document_path, context):
        if isinstance(value, dict):
            for key, child in value.items():
                if key in {"src", "href"}:
                    self.reference(child, document_path, context + ": " + key)
                self.flight_value(child, document_path, context)
        elif isinstance(value, list):
            for child in value:
                self.flight_value(child, document_path, context)

    def flight(self, scripts, document_path, context, ssr_cards=None, ssr_item_lists=None):
        # Parse the protocol as UTF-8 bytes, independently of the build helper.
        # T records specify byte lengths and need not end at a script boundary.
        chunks = []
        for script in scripts:
            match = FLIGHT_PUSH.fullmatch(script)
            if not match:
                continue
            try:
                payload = json.loads(match[1])
            except json.JSONDecodeError as error:
                self.errors.append(f"{context}: invalid Flight script: {error}")
                continue
            if isinstance(payload, list) and len(payload) > 1 and payload[0] == 1 and isinstance(payload[1], str):
                chunks.append(payload[1])
        if not self.require(bool(chunks), f"{context}: missing Flight data"):
            return
        stream = "".join(chunks).encode("utf-8")
        position = 0
        canonical = None
        records = {}
        while position < len(stream):
            if stream[position:position + 1] == b"\n":
                position += 1
                continue
            header = re.match(rb"([0-9a-f]*):", stream[position:])
            if not self.require(header is not None, f"{context}: malformed Flight record at byte {position}"):
                break
            key = header[1].decode("ascii")
            position += header.end()
            text = re.match(rb"T([0-9a-f]+),", stream[position:])
            if text:
                length = int(text[1], 16)
                position += text.end()
                body = stream[position:position + length]
                if not self.require(len(body) == length, f"{context}: Flight {key} text record is shorter than its byte length"):
                    break
                try:
                    decoded = body.decode("utf-8")
                    # The site's text records contain JSON-LD. Validating it
                    # also catches byte lengths that cut or consume a record.
                    value = json.loads(decoded)
                    records[key] = value
                except (UnicodeDecodeError, json.JSONDecodeError) as error:
                    self.errors.append(f"{context}: Flight {key} text byte length/content mismatch: {error}")
                    break
                self.flight_value(value, document_path, f"{context}: Flight {key}")
                self.counts["text_records"] += 1
                position += length
                continue
            end = stream.find(b"\n", position)
            if end < 0:
                end = len(stream)
            record = stream[position:end].decode("utf-8")
            position = end + 1
            if key == "0":
                try:
                    canonical = json.loads(record)
                except json.JSONDecodeError as error:
                    self.errors.append(f"{context}: invalid canonical Flight data: {error}")
            if record.startswith("I["):
                try:
                    imported = json.loads(record[1:])
                    paths = imported[1]
                    if not isinstance(paths, list) or len(paths) % 2:
                        raise ValueError("chunk list must contain ID/path pairs")
                    for asset in paths[1::2]:
                        if not isinstance(asset, str) or not asset.startswith("static/chunks/"):
                            raise ValueError(f"unexpected chunk path: {asset!r}")
                        self.reference(self.base + "_next/" + asset, document_path, f"{context}: Flight import")
                        self.counts["imports"] += 1
                except (json.JSONDecodeError, IndexError, TypeError, ValueError) as error:
                    self.errors.append(f"{context}: invalid Flight import: {error}")
            tagged = re.match(r"[A-Z]*([\[{].*)", record, re.S)
            if tagged:
                try:
                    value = json.loads(tagged[1])
                    records[key] = value
                    self.flight_value(value, document_path, f"{context}: Flight {key}")
                except json.JSONDecodeError:
                    pass  # Other protocol tags are not JSON records.
        if self.require(isinstance(canonical, dict), f"{context}: missing canonical Flight record") and self.base != "/":
            self.require(canonical.get("p") == self.base.rstrip("/"), f"{context}: incorrect Flight asset prefix")
            self.require(canonical.get("c") == document_path.split("/"), f"{context}: incorrect Flight canonical route")
        if ssr_cards is not None:
            self.project_card_order(records, ssr_cards, context)
        if ssr_item_lists is not None:
            item_lists = [value for value in records.values()
                          if isinstance(value, dict) and value.get("@type") == "ItemList"]
            normalized = lambda values: sorted(json.dumps(value, sort_keys=True, ensure_ascii=False) for value in values)
            self.require(normalized(item_lists) == normalized(ssr_item_lists),
                         f"{context}: Flight ItemList order/content differs from SSR")

    def project_card_order(self, records, ssr_cards, context):
        # A card may live in another record, such as Bard AI's $L32. Comparing
        # serialized record order would misread the hydrated DOM's order.
        reference = re.compile(r"^\$(?:L)?([0-9a-f]+)$")

        def resolved(value, active):
            if isinstance(value, str):
                match = reference.fullmatch(value)
                if match and match[1] in records and match[1] not in active:
                    return records[match[1]], active | {match[1]}
            return value, active

        def number(value, active):
            value, active = resolved(value, active)
            if isinstance(value, dict):
                if "pnum" in value.get("className", "").split():
                    return str(value.get("children", "")).strip()
                children = value.values()
            elif isinstance(value, list):
                children = value
            else:
                return None
            for child in children:
                found = number(child, active)
                if found is not None:
                    return found
            return None

        def cards(value, active):
            value, active = resolved(value, active)
            found = []
            if isinstance(value, dict):
                if value.get("id") in PROJECT_CARD_IDS:
                    found.append((value["id"], number(value, active)))
                children = value.values()
            elif isinstance(value, list):
                children = value
            else:
                return found
            for child in children:
                found.extend(cards(child, active))
            return found

        self.require(len(ssr_cards) == len(PROJECT_CARD_IDS) and {card for card, _ in ssr_cards} == PROJECT_CARD_IDS,
                     f"{context}: missing or duplicate SSR project cards")
        self.require([n for _, n in ssr_cards] == [f"{i:02}" for i in range(1, len(ssr_cards) + 1)],
                     f"{context}: SSR project card numbers are not sequential")
        complete = [(key, order) for key, value in records.items()
                    if len(order := cards(value, {key})) == len(PROJECT_CARD_IDS)
                    and {card for card, _ in order} == PROJECT_CARD_IDS]
        self.require(bool(complete), f"{context}: missing complete Flight project card tree")
        for key, order in complete:
            self.require(order == ssr_cards, f"{context}: Flight {key} project order/numbers differ from SSR")

    def pages(self):
        for relative, route in (("index.html", ""), ("en/index.html", "en/")):
            target = self.site / relative
            if not self.require(target.is_file(), f"Missing page: {relative}"):
                continue
            page = Page()
            page.feed(target.read_text(encoding="utf-8"))
            document_path = self.base + route
            for tag, value in page.references:
                self.reference(value, document_path, f"{relative}: {tag}")
            self.require(page.canonicals == [document_path], f"{relative}: incorrect canonical link: {page.canonicals!r}")
            item_lists = []
            for content in page.structured_scripts:
                try:
                    value = json.loads(content)
                    if isinstance(value, dict) and value.get("@type") == "ItemList":
                        item_lists.append(value)
                except json.JSONDecodeError as error:
                    self.errors.append(f"{relative}: invalid SSR structured data: {error}")
            self.flight(page.scripts, document_path, relative,
                        [(card, page.card_numbers[card].strip()) for card in page.card_order], item_lists)

    def feature_boards(self, features, project, context):
        if not isinstance(features, list) or not features:
            raise ValueError("missing feature boards")
        ids = set()

        def positive(value):
            return type(value) in (int, float) and math.isfinite(value) and value > 0

        def asset(value):
            if not isinstance(value, str) or not value.startswith(self.base + f"assets/{project}/"):
                raise ValueError("feature asset is outside its project")
            pathname = unquote(urlsplit(value).path)
            if "\\" in pathname or any(part in (".", "..") for part in pathname.split("/")):
                raise ValueError("invalid feature asset path")
            project_dir = (self.site / "assets" / project).resolve()
            if not (self.site / pathname[len(self.base):]).resolve().is_relative_to(project_dir):
                raise ValueError("feature asset is outside its project")
            self.reference(value, self.base, context)

        for feature in features:
            if not isinstance(feature, dict) or not isinstance(feature.get("id"), str) or not re.fullmatch(r"[A-Za-z0-9_-]+", feature["id"]) or feature["id"] in ids:
                raise ValueError("missing, invalid or duplicate feature ID")
            ids.add(feature["id"])
            if not isinstance(feature.get("title"), str) or not feature["title"].strip():
                raise ValueError("missing feature title")
            if any(type(feature.get(key)) is not int or not positive(feature[key]) for key in ("width", "height")):
                raise ValueError("invalid feature board dimensions")
            asset(feature.get("src"))
            if ("video" in feature) == ("videos" in feature):
                raise ValueError("feature boards need exactly one video format")
            multiple = "videos" in feature
            videos = feature["videos"] if multiple else [feature["video"]]
            if not isinstance(videos, list) or not videos:
                raise ValueError("missing feature videos")
            titles = set()
            for video in videos:
                if not isinstance(video, dict) or video.get("type") != "video" or any(type(video.get(key)) is not int or not positive(video[key]) for key in ("width", "height")):
                    raise ValueError("invalid feature video")
                if multiple:
                    title = video.get("title")
                    if not isinstance(title, str) or not title.strip() or title.strip() in titles:
                        raise ValueError("missing or duplicate feature video title")
                    titles.add(title.strip())
                asset(video.get("src"))
                asset(video.get("poster"))
                frame = video.get("frame")
                if not isinstance(frame, dict) or any(not positive(frame.get(key)) for key in ("width", "height")):
                    raise ValueError("invalid feature video frame dimensions")
                if any(type(frame.get(key)) not in (int, float) or not math.isfinite(frame[key]) or frame[key] < 0 for key in ("x", "y", "radius")):
                    raise ValueError("invalid feature video frame position")
                stroke = frame.get("stroke", 0)
                if type(stroke) not in (int, float) or not math.isfinite(stroke) or stroke < 0:
                    raise ValueError("invalid feature video frame stroke")
                if frame["x"] + frame["width"] > feature["width"] or frame["y"] + frame["height"] > feature["height"] or frame["radius"] > min(frame["width"], frame["height"]) / 2 or stroke >= min(frame["width"], frame["height"]):
                    raise ValueError("feature video frame exceeds its board")

    def manifests(self):
        for project in PROJECTS:
            relative = f"assets/{project}/portfolio-manifest.json"
            target = self.site / relative
            if not self.require(target.is_file(), f"Missing manifest: {relative}"):
                continue
            try:
                manifest = json.loads(target.read_text(encoding="utf-8"))
                sections = manifest["sections"]
                if not isinstance(sections, list) or not sections:
                    raise ValueError("missing portfolio sections")
                group_ids = set()
                if "groups" in manifest:
                    groups = manifest["groups"]
                    if not isinstance(groups, list) or not groups:
                        raise ValueError("missing portfolio groups")
                    for group in groups:
                        if not isinstance(group.get("id"), str) or not re.fullmatch(r"[A-Za-z0-9_-]+", group["id"]) or group["id"] in group_ids:
                            raise ValueError("missing, invalid or duplicate group ID")
                        if not isinstance(group.get("title"), str) or not group["title"].strip():
                            raise ValueError("missing group title")
                        group_ids.add(group["id"])
                section_ids = set()
                for section in sections:
                    if not isinstance(section.get("id"), str) or not re.fullmatch(r"[A-Za-z0-9_-]+", section["id"]) or section["id"] in section_ids:
                        raise ValueError("missing, invalid or duplicate section ID")
                    if not isinstance(section.get("title"), str) or not section["title"].strip():
                        raise ValueError("missing section title")
                    if "group" in section and (not isinstance(section["group"], str) or section["group"] not in group_ids):
                        raise ValueError("invalid section group")
                    if "layout" in section and section["layout"] != "media-row":
                        raise ValueError("invalid section layout")
                    section_ids.add(section["id"])
                    if "type" in section and section["type"] not in ("image", "video", "text", "component"):
                        raise ValueError("invalid section type")
                    if "component" in section and section.get("type") != "component":
                        raise ValueError("component configuration requires a component section")
                    if "features" in section and section.get("type") != "text":
                        raise ValueError("feature boards require a text section")
                    if section.get("type") == "component":
                        if (project, section["id"], section.get("component")) not in {
                            ("copilot-macos-ui-kit", "toast", "toast"),
                            ("copilot-mac", "tasks-elicitations", "elicitations"),
                        }:
                            raise ValueError("unknown portfolio component")
                        if any(key in section for key in ("src", "pages", "layout", "placeholder", "paragraphs", "width", "height")):
                            raise ValueError("component sections cannot contain text, media or placeholders")
                        continue
                    if section.get("type") == "text":
                        if any(key in section for key in ("layout", "placeholder")):
                            raise ValueError("text sections cannot contain media rows or placeholders")
                        for locale in ("zh", "en"):
                            paragraphs = section.get("paragraphs", {}).get(locale)
                            if not isinstance(paragraphs, list) or not paragraphs or any(not isinstance(text, str) or not text.strip() for text in paragraphs):
                                raise ValueError(f"missing or invalid {locale} text paragraphs")
                        if "features" in section:
                            self.feature_boards(section["features"], project, relative)
                        if "pages" not in section:
                            continue
                    if section.get("placeholder") is True:
                        continue
                    media_row = section.get("layout") == "media-row"
                    images = section.get("pages", [section])
                    if not isinstance(images, list) or not images:
                        raise ValueError("missing portfolio images")
                    row_dimensions = None
                    for image in images:
                        if any(type(image.get(key)) is not int or image[key] < 1 for key in ("width", "height")):
                            raise ValueError("invalid media dimensions")
                        if media_row:
                            if image.get("type") not in ("video", "placeholder"):
                                raise ValueError("media rows only support videos and placeholders")
                            dimensions = (image["width"], image["height"])
                            if row_dimensions is not None and dimensions != row_dimensions:
                                raise ValueError("media row dimensions must match")
                            row_dimensions = dimensions
                        if image.get("type") == "placeholder":
                            if not media_row:
                                raise ValueError("media placeholders require a media row")
                            continue
                        src = image["src"]
                        if not isinstance(src, str) or not src.startswith(self.base + f"assets/{project}/"):
                            raise ValueError(f"image path is outside its project: {src!r}")
                        if "mobile" in image:
                            mobile = image["mobile"]
                            if image.get("type") == "video" or not isinstance(mobile, dict):
                                raise ValueError("invalid mobile image")
                            if any(type(mobile.get(key)) is not int or mobile[key] < 1 for key in ("width", "height")):
                                raise ValueError("invalid mobile image dimensions")
                            mobile_src = mobile["src"]
                            if not isinstance(mobile_src, str) or not mobile_src.startswith(self.base + f"assets/{project}/"):
                                raise ValueError(f"mobile image path is outside its project: {mobile_src!r}")
                            self.reference(mobile_src, self.base, relative)
                        if image.get("type") == "video":
                            poster = image["poster"]
                            project_dir = (self.site / "assets" / project).resolve()
                            for name, value in (("video", src), ("poster", poster)):
                                if not isinstance(value, str) or not value.startswith(self.base + f"assets/{project}/"):
                                    raise ValueError(f"{name} path is outside its project: {value!r}")
                                asset_path = unquote(urlsplit(value).path)[len(self.base):]
                                if not (self.site / asset_path).resolve().is_relative_to(project_dir):
                                    raise ValueError(f"{name} path is outside its project: {value!r}")
                            self.reference(poster, self.base, relative)
                        self.reference(src, self.base, relative)
                self.counts["manifests"] += 1
            except (json.JSONDecodeError, KeyError, TypeError, ValueError, AttributeError) as error:
                self.errors.append(f"{relative}: invalid manifest: {error}")

    def stylesheets(self):
        for target in self.site.rglob("*.css"):
            # Source previews have ignored archives/build outputs alongside
            # their actual public directories; inspect only served styles.
            relative = target.relative_to(self.site)
            if relative.parts[0] not in {"styles", "_next"}:
                continue
            css = re.sub(r"/\*.*?\*/", "", target.read_text(encoding="utf-8"), flags=re.S)
            for match in CSS_URL.finditer(css):
                value = next(group for group in match.groups() if group is not None).strip()
                self.reference(value, self.base + relative.as_posix(), str(relative))

    def publication_scope(self):
        if self.base == "/" and not (self.site / ".pages-build").is_file():
            return
        forbidden = {"tools", "tests", "work", ".git"}
        for target in self.site.rglob("*"):
            relative = target.relative_to(self.site)
            self.require(not forbidden.intersection(relative.parts), f"Non-public directory included in deployment: {relative}")
            self.require(not target.name.startswith(".env"), f"Environment file included in deployment: {relative}")
        self.require((self.site / ".nojekyll").is_file(), "Deployment is missing .nojekyll")

    def run(self):
        if not self.require(self.site.is_dir(), f"Site directory does not exist: {self.site}"):
            return False
        self.pages()
        self.manifests()
        self.stylesheets()
        self.publication_scope()
        return not self.errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--site-dir", type=Path, default=ROOT)
    parser.add_argument("--base-path", default="/")
    arguments = parser.parse_args()
    if not re.fullmatch(r"/(?:[A-Za-z0-9_-]+/)*", arguments.base_path):
        parser.error("--base-path must start and end with / and contain URL path segments")
    check = IntegrityCheck(arguments.site_dir, arguments.base_path)
    if not check.run():
        for error in check.errors:
            print("FAIL:", error)
        raise SystemExit(1)
    counts = check.counts
    print(f"Passed: {arguments.base_path} — two pages, {counts['manifests']} manifests, "
          f"{counts['references']} local references, {counts['imports']} Flight imports, "
          f"{counts['text_records']} UTF-8 text records, and deployment scope.")
