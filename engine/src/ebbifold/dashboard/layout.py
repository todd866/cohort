"""Shared accessible layout for the local dashboard."""

from html import escape
from urllib.parse import quote

from .materials import material_url
from .navigation import DASHBOARD_SECTIONS

SECTION_SLUGS = {
    name: {"Mastery Check": "mastery", "Educational Studio": "studio"}.get(
        name, name.lower()
    )
    for name in DASHBOARD_SECTIONS
}


def esc(value) -> str:
    return escape(str(value), quote=True)


def link(label: str, href: str) -> str:
    return f'<a href="{esc(href)}">{esc(label)}</a>'


def material(label: str, path: str) -> str:
    return link(label, material_url(path))


def topic_url(topic: str, implementation: str | None = None) -> str:
    base = "/topics/" + quote(topic, safe="")
    return (
        base + "?implementation=" + quote(implementation, safe="")
        if implementation
        else base
    )


def shell(title: str, body: str) -> str:
    modes = [link(name, "/sections/" + slug) for name, slug in SECTION_SLUGS.items()]
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)} · Ebbifold</title><style>
:root {{color-scheme:light; font-family:system-ui,sans-serif;color:#1e293b;background:#f7f8fa}}
body {{margin:0}} nav,main {{padding:1rem max(1rem,calc((100% - 64rem)/2))}} nav {{background:#19273d;display:flex;gap:1rem;flex-wrap:wrap}}
nav a {{color:#e2edff}} main {{padding-bottom:3rem}} a {{color:#164a95}} a:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible {{outline:3px solid #bf6810;outline-offset:3px}}
li {{margin:.35rem 0}} code,pre {{font-family:ui-monospace,monospace;overflow-wrap:anywhere}} pre {{background:#e9eff5;padding:.85rem;white-space:pre-wrap}}
table {{border-collapse:collapse}} th,td {{border:1px solid #a5b3c0;padding:.45rem;text-align:left;vertical-align:top}} .table-scroll {{overflow-x:auto}}
form,label {{display:block;margin:.75rem 0}} input,textarea {{font:inherit;max-width:100%;box-sizing:border-box}} textarea {{width:36rem}}
button {{font:inherit;padding:.4rem .8rem;cursor:pointer}} details {{margin:.65rem 0 0 .5rem}} summary {{cursor:pointer}}
.lesson-line {{margin:.45rem 0;line-height:1.5}} main {{overflow-wrap:anywhere}}
</style></head><body><nav aria-label="Dashboard sections">{link("Daily study", "/")} {" ".join(modes)}</nav><main>{body}</main></body></html>"""
