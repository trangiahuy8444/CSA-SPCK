"""Ghép build/index.tpl.html + build/base.css thành site/index.html
và build/gv.tpl.html + build/base.css thành site/gv.html.

Chạy từ thư mục gốc dự án: python3 build/build.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE_DIR = ROOT / "site"
SITE_DIR.mkdir(parents=True, exist_ok=True)

css = (ROOT / "build" / "base.css").read_text(encoding="utf-8")

tpl = (ROOT / "build" / "index.tpl.html").read_text(encoding="utf-8")
assert "/*CSS*/" in tpl, "Thiếu chỗ giữ chỗ /*CSS*/ trong build/index.tpl.html"
out = SITE_DIR / "index.html"
out.write_text(tpl.replace("/*CSS*/", css, 1), encoding="utf-8")
print(f"Đã ghi {out.relative_to(ROOT)} ({out.stat().st_size} byte)")

gv_tpl_path = ROOT / "build" / "gv.tpl.html"
if gv_tpl_path.exists():
    gv_tpl = gv_tpl_path.read_text(encoding="utf-8")
    assert "/*CSS*/" in gv_tpl, "Thiếu chỗ giữ chỗ /*CSS*/ trong build/gv.tpl.html"
    gv_out = SITE_DIR / "gv.html"
    gv_out.write_text(gv_tpl.replace("/*CSS*/", css, 1), encoding="utf-8")
    print(f"Đã ghi {gv_out.relative_to(ROOT)} ({gv_out.stat().st_size} byte)")
