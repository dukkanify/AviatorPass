#!/usr/bin/env python3
"""Generate the static Rakhys clone into public/."""

from __future__ import annotations

import json
import re
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
DATA = ROOT / "data"

RIYAL = (
    '<svg class="riyal" viewBox="0 0 1124.14 1256.39" aria-hidden="true">'
    '<path d="M699.62,1113.02h0c-20.06,44.48-33.32,92.75-38.4,143.37l424.51-90.24c20.06-44.47,33.31-92.75,38.4-143.37l-424.51,90.24Z"></path>'
    '<path d="M1085.73,895.8c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.33v-135.2l292.27-62.11c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.27V66.13c-50.67,28.45-95.67,66.32-132.25,110.99v403.35l-132.25,28.11V0c-50.67,28.44-95.67,66.32-132.25,110.99v525.69l-295.91,62.88c-20.06,44.47-33.33,92.75-38.42,143.37l334.33-71.05v170.26l-358.3,76.14c-20.06,44.47-33.32,92.75-38.4,143.37l375.04-79.7c30.53-6.35,56.77-24.4,73.83-49.24l68.78-101.97v-.02c7.14-10.55,11.3-23.27,11.3-36.97v-149.98l132.25-28.11v270.4l424.53-90.28Z"></path>'
    "</svg>"
)

AR_STORES = [
    "نون", "أمازون", "إيباي", "اكسترا", "جرير", "كارفور", "علي اكسبرس", "محلي", "مزيد",
    "اون اوف", "المنيع", "الشتاء والصيف", "مكعب", "السيف غاليري", "لولو هايبر ماركت",
    "الصندوق الأسود", "جهازك", "الخنيزان", "شرف دي جي", "ساكو", "بريق الأجهزة", "تمكين",
    "ألف", "الشويرد", "العمودي", "الكترو هوم", "قصر الاواني", "تكنوبيست", "مي.ستورز",
    "نجوم العمران", "بي اتش ستور", "عبد الواحد", "غسان", "الدانوب", "بور تك", "العيسائي",
    "ردسي", "المطوع", "المتجر المتكامل", "بلو سمارت", "مجموعة شاكر", "السلطان", "الشثري",
    "الحسياني", "عبد اللطيف جميل", "الزقزوق", "بُقشان", "الحركان", "الشبكة الجديدة", "سيلزون",
]

UA = "Mozilla/5.0 (compatible; RakhysClone/1.0)"

DEALS = [
    ("realme-c75-128gb-4gb-ram-purple-russian-version-VC_2137405", "ريلمي C75‏ - 128 جيجابايت - 4 جيجابايت رام - بنفسجي - النسخة الروسية", "Realme C75 - 128GB - 4GB RAM - Purple - Russian Version", 763.57, 2118.68, 64, "https://ae-pic-a1.aliexpress-media.com/kf/S940304b189e443e88fe953901f1cd485X.jpg", "ريلمي", "Realme"),
    ("realme-c75-128gb-4gb-ram-green-russian-version-VC_2137404", "ريلمي C75‏ - 128 جيجابايت - 4 جيجابايت رام - أخضر - النسخة الروسية", "Realme C75 - 128GB - 4GB RAM - Green - Russian Version", 763.57, 2118.68, 64, "https://ae-pic-a1.aliexpress-media.com/kf/S110c2f04dc8644c283fa77f2267c2f7bX.jpg", "ريلمي", "Realme"),
    ("realme-p4-lite-128gb-4gb-ram-purple-global-version-VC_2163931", "ريلمي P4 لايت - 128 جيجابايت - 4 جيجابايت رام - أرجواني - نسخة عالمية", "Realme P4 Lite - 128GB - 4GB RAM - Purple - Global Version", 728.85, 2022.33, 64, "https://ae-pic-a1.aliexpress-media.com/kf/S06a006fddb1b4aac8350dbd1c865fbc1U.jpg", "ريلمي", "Realme"),
    ("realme-p4-lite-128gb-4gb-ram-grey-global-version-VC_2163930", "ريلمي P4 لايت - 128 جيجابايت - 4 جيجابايت رام - رمادي - نسخة عالمية", "Realme P4 Lite - 128GB - 4GB RAM - Grey - Global Version", 728.85, 2022.33, 64, "https://ae-pic-a1.aliexpress-media.com/kf/Sec883bcc4513469b8193593d6cb3e1d1V.jpg", "ريلمي", "Realme"),
    ("realme-p4-lite-256gb-4gb-ram-purple-global-version-VC_2163933", "ريلمي P4 لايت - 256 جيجابايت - 4 جيجابايت رام - بنفسجي - نسخة عالمية", "Realme P4 Lite - 256GB - 4GB RAM - Purple - Global Version", 843.66, 2311.38, 64, "https://ae-pic-a1.aliexpress-media.com/kf/S263872ec60b546dd8585fc2afbd64651K.jpg", "ريلمي", "Realme"),
    ("realme-p4-lite-256gb-4gb-ram-grey-global-version-VC_2163932", "ريلمي P4 لايت - 256 جيجابايت - 4 جيجابايت رام - رمادي - إصدار عالمي", "Realme P4 Lite - 256GB - 4GB RAM - Grey - Global Version", 843.66, 2311.38, 64, "https://ae-pic-a1.aliexpress-media.com/kf/Sd6224bd95cdb4fc58a4effad92837291E.jpg", "ريلمي", "Realme"),
    ("realme-15-pro-5g-512gb-12gb-ram-VC_2037157", "ريلمي 15 برو - 5G‏ - 512 جيجابايت - 12 جيجابايت رام", "Realme 15 Pro - 5G - 512GB - 12GB RAM", 1734.82, 4623.72, 62, "https://ae-pic-a1.aliexpress-media.com/kf/S5e0a28882c5442d1bc501b81a0c4e10aE.jpg", "ريلمي", "Realme"),
    ("realme-15-pro-5g-256gb-12gb-ram-silver-VC_2037156", "ريلمي 15 برو - 5G‏ - 256 جيجابايت - 12 جيجابايت رام - فضي", "Realme 15 Pro - 5G - 256GB - 12GB RAM - Silver", 1662.52, 4431.02, 62, "https://ae-pic-a1.aliexpress-media.com/kf/See0db7cac62f490cb89db30c2e0f7caeZ.jpg", "ريلمي", "Realme"),
    ("oukitel-c17-mini-64gb-global-version-VC_1861071", "أوكيتيل C17 ميني - 64 جيجابايت - الإصدار العالمي", "Oukitel C17 Mini - 64GB - Global Version", 461.31, 1156.13, 60, "https://ae-pic-a1.aliexpress-media.com/kf/Se5c58662fe5d40909ac294218053fab62.jpg", "أوكيتيل", "Oukitel"),
    ("oukitel-c17-mini-64gb-orange-global-version-VC_1861070", "أوكيتيل C17 ميني - 64 جيجابايت - برتقالي - نسخة عالمية", "Oukitel C17 Mini - 64GB - Orange - Global Version", 461.31, 1156.13, 60, "https://ae-pic-a1.aliexpress-media.com/kf/S8242c94d3e8c406780fc3d5c3ab9cc1bF.jpg", "أوكيتيل", "Oukitel"),
]

C75_GALLERY = [
    "https://ae-pic-a1.aliexpress-media.com/kf/S66ab4b57a7dc45d6898e4f4796c67356l.jpg",
    "https://ae-pic-a1.aliexpress-media.com/kf/Saa4d4332c76c4feb961cb924a32905fd4.jpg",
    "https://ae-pic-a1.aliexpress-media.com/kf/S9e84b50872964f4f8bdfdfb90628a71cL.jpg",
    "https://ae-pic-a1.aliexpress-media.com/kf/S88faa8e81fb146baa423abf74b9eaa60d.jpg",
    "https://ae-pic-a1.aliexpress-media.com/kf/Sb393b4060f9a42a4a9e2db88c8d73220z.jpg",
    "https://ae-pic-a1.aliexpress-media.com/kf/Seb8827793a3643e58141665ecc64c8d9v.jpg",
]

STATIC_ASSETS = {
    "logo": "https://rakhys.com/image/logo.svg",
    "logoLight": "https://rakhys.com/image/logo-light.svg",
    "logoPng": "https://rakhys.com/image/logo.png",
    "og": "https://rakhys.com/image/rakhys-og.png",
    "offer1": "https://cdn.rakhys.com/images/offers/mY27a1tDcTyJjUTt883qkp5TJoXbBDmrBOS1AtKX.webp",
    "offer2": "https://cdn.rakhys.com/images/offers/0AmmQov6hOvcJSKKq37U8A75srBMbQqsLV90q4i2.webp",
    "badgeAli": "https://cdn.rakhys.com/images/stores-badge/01M0MSK4X33J3RDCKY89AXJC5X.webp",
    "promoWide": "https://cdn.rakhys.com/images/home_content/01M2Q5SJM2ED8ZWB2SEPED8FHG.webp",
    "promoNoon": "https://cdn.rakhys.com/images/home_content/01M2Q5TPE1GKESHA5Q9S1Z1Z88.webp",
    "promoAli": "https://cdn.rakhys.com/images/home_content/01M2Q5VH531BRBH4Y544D8W95S.webp",
    "promoIphone": "https://cdn.rakhys.com/images/home_content/01M2J88J0ZFADDFEV2Z4YHT7YB.webp",
    "tileLaptop": "https://cdn.rakhys.com/images/home_content/01M2HXHFQA27QAVFMTCF3A1EBB.webp",
    "tileTv": "https://cdn.rakhys.com/images/home_content/01M2HXY1W9KNX9MFCQG3PQZMH7.webp",
    "tileTablet": "https://cdn.rakhys.com/images/home_content/01M2HXZ67X8VH7PQ15HAYHBJBN.webp",
    "tileCamera": "https://cdn.rakhys.com/images/home_content/01M2HY1H9RRSD3W22NVJPR6N25.webp",
    "popPhone": "https://cdn.rakhys.com/images/home_content/01M2HY3CJ09JVXKTQ5Z32390SB.webp",
    "popTablet": "https://cdn.rakhys.com/images/home_content/01M2HY540AVCX3HGP5KP3HWDZP.webp",
    "popLaptop": "https://cdn.rakhys.com/images/home_content/01M2HY6461NVGHZGCBWCWK290T.webp",
    "popTv": "https://cdn.rakhys.com/images/home_content/01M2HY75JYYAB1Y2GBCFPHQM7J.webp",
    "popFridge": "https://cdn.rakhys.com/images/home_content/01M2HY8AK96ZHV6WM0G1ZWYJAS.webp",
    "popWasher": "https://cdn.rakhys.com/images/home_content/01M2HY950TTB40Q9P2DKVK8X37.webp",
    "bigFridge": "https://cdn.rakhys.com/images/home_content/01M2HYRE9SDB1Z371HAFQ5V5T3.webp",
    "bigWasher": "https://cdn.rakhys.com/images/home_content/01M2HYCKF8VGEJBZHEXX1HR4NZ.webp",
    "bigOven": "https://cdn.rakhys.com/images/home_content/01M2HZ0XE0YDN5NP6VBKJ4MJR9.webp",
    "bigDish": "https://cdn.rakhys.com/images/home_content/01M2HYGFV3DFDPXTMEATWQVBH2.webp",
    "smallVac": "https://cdn.rakhys.com/images/home_content/01M2HYJV5Q4EB2NQDER0YTR2RH.webp",
    "smallCoffee": "https://cdn.rakhys.com/images/home_content/01M2HYM3NBBZXT2DC70BWGB9FC.webp",
    "smallIron": "https://cdn.rakhys.com/images/home_content/01M2HYNRAF4G6D783GPB9WZ8E4.webp",
    "smallCam": "https://cdn.rakhys.com/images/home_content/01M2HYN0V13RCKSJ9BMH85GFD5.webp",
}


def fetch(url: str, dest: Path) -> str:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 0:
        return "/" + dest.relative_to(PUBLIC).as_posix()
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            data = res.read()
        if not data:
            raise RuntimeError("empty")
        dest.write_bytes(data)
        return "/" + dest.relative_to(PUBLIC).as_posix()
    except Exception as exc:  # noqa: BLE001
        print("download failed", url, exc)
        return url


def ext_of(url: str) -> str:
    path = urllib.parse.urlparse(url).path
    suffix = Path(path).suffix.lower()
    if suffix in {".svg", ".png", ".jpg", ".jpeg", ".webp", ".gif"}:
        return suffix
    return ".img"


def money(n: float) -> str:
    return f"{n:,.2f}"


def q(params: dict) -> str:
    return urllib.parse.urlencode(params, quote_via=urllib.parse.quote)


def slug_title(slug: str) -> str:
    base = re.sub(r"-VC_.*$", "", slug).replace("-", " ")
    return " ".join(w.upper() if w.lower() in {"gb", "ram", "5g", "4g", "cn"} else w.capitalize() for w in base.split())


def price_html(value: float | None, struck: bool = False) -> str:
    if value is None:
        return ""
    cls = "was" if struck else "price"
    return f'<div class="{cls}">{RIYAL}<span>{money(value)}</span></div>'


def card(p: dict, lang: str) -> str:
    name = escape(p["en"] if lang == "en" else p["ar"])
    store = escape(p["storeEn"] if lang == "en" else p["storeAr"])
    from_lbl = "From" if lang == "en" else "من"
    stores_lbl = "stores" if lang == "en" else "متجر"
    compare = "Compare" if lang == "en" else "قارن"
    badge = f'<span class="badge">{p["discount"]}%</span>' if p.get("discount") else ""
    return f'''<a class="pcard" href="/{lang}/products/{p["slug"]}/">
      <div class="shot" style="background-image:url('{p["image"]}')">{badge}</div>
      <div class="meta">
        <div class="storeline"><img src="{p["badge"]}" alt="{store}"><span>{from_lbl} {p["stores"]} {stores_lbl}</span></div>
        <h3>{name}</h3>
        {price_html(p.get("price"))}
        {price_html(p.get("was"), True)}
        <label class="compare" onclick="event.preventDefault();event.stopPropagation()"><input type="checkbox"> {compare}</label>
      </div>
    </a>'''


COPY = {
    "ar": {
        "dir": "rtl",
        "title_home": "راخص | أذكى تطبيق لمقارنة أسعار الإلكترونيات في السعودية",
        "desc": "قارن أسعار الأجهزة الإلكترونية في السعودية بسهولة. راخص يجمع أفضل العروض من أشهر المتاجر مثل: أمازون ونون واكسترا وجرير، ويساعدك في اختيار الأفضل باستخدام الذكاء الاصطناعي.",
        "search": "ابحث عن المنتجات",
        "signin": "تسجيل الدخول",
        "account": "الحساب",
        "lang_top": "العربية",
        "lang_bot": "English",
        "other": "en",
        "categories": "الأقسام",
        "nav": [
            ("المتاجر", "/ar/stores/"),
            ("هواتف ذكية", "/ar/products/?" + q({"sort": "updated_at:desc", "subcategory": "هواتف ذكية", "category": "الجوالات والأجهزة اللوحية"})),
            ("أجهزة لوحية", "/ar/products/?" + q({"sort": "updated_at:desc", "subcategory": "أجهزة لوحية", "category": "الجوالات والأجهزة اللوحية"})),
            ("لابتوبات", "/ar/products/?" + q({"sort": "updated_at:desc", "subcategory": "لابتوبات", "category": "أجهزة الكمبيوتر"})),
            ("تلفزيونات", "/ar/products/?" + q({"sort": "updated_at:desc", "subcategory": "تلفزيونات", "category": "التلفزيونات وأجهزة عرض"})),
            ("ثلاجات", "/ar/products/?" + q({"sort": "updated_at:desc", "subcategory": "ثلاجات", "category": "الأجهزة الكبيرة"})),
            ("غسالات ومجففات", "/ar/products/?" + q({"sort": "updated_at:desc", "subcategory": "غسالات ومجففات", "category": "الأجهزة الكبيرة"})),
        ],
        "intel": "ذكاء راخص",
        "best": "أفضل العروض",
        "chips": [
            ("هواتف ذكية", "هواتف ذكية", True),
            ("أجهزة لوحية", "أجهزة لوحية", False),
            ("لابتوبات", "لابتوبات", False),
            ("تلفزيونات", "تلفزيونات", False),
            ("ثلاجات", "ثلاجات", False),
            ("غسالات ومجففات", "غسالات ومجففات", False),
        ],
        "corner": "ركن العروض من أجلك",
        "clearance": "خصم حتى 95% | عروض التصفية",
        "iphone": "أبل آيفون 18 برو",
        "popular": "الأقسام الشائعة",
        "large": "خصم حتى 80% | الأجهزة المنزلية الكبيرة",
        "small": "خصم حتى 85% | الأجهزة المنزلية الصغيرة",
        "blurb": "راخص | أذكى تطبيق لمقارنة أسعار الإلكترونيات في السعودية من مكان واحد، تتبع تغير الأسعار واكتشف أفضل العروض الحقيقية عبر أشهر المتاجر: أمازون، نون، جرير، وإكسترا ووفر في كل عملية شراء.",
        "f_info": "احصل على المعلومات",
        "about": "من نحن",
        "faq": "الأسئلة الشائعة",
        "f_support": "دعم العملاء",
        "contact": "تواصل معنا",
        "f_shop": "تسوق معنا",
        "deals": "العروض والخصومات",
        "stores": "المتاجر",
        "f_app": "حمل التطبيق",
        "dl_on": "تنزيل من",
        "get_on": "احصل عليه من",
        "terms": "الشروط والأحكام",
        "privacy": "سياسة الخصوصية",
        "rights": "© 2026 NexuMind . جميع الحقوق محفوظة.<br>شركة العقل المترابط لتقنية المعلومات.<br>س. ت. 1009120875 | الرقم الضريبي 312608456100003",
        "products_word": "منتج",
        "ask": "اسأل راشد",
        "hello_name": "راشد",
        "hello": "مرحبًا، كيف يمكنني مساعدتك؟",
        "login_title": "تسجيل الدخول",
        "email": "البريد الإلكتروني",
        "password": "كلمة المرور",
        "close": "إغلاق",
        "home": "الرئيسية",
    },
    "en": {
        "dir": "ltr",
        "title_home": "Rakhys | The smartest app for comparing electronics prices in Saudi Arabia",
        "desc": "Compare electronics prices in Saudi Arabia. Rakhys gathers the best offers from stores such as Amazon, Noon, Extra and Jarir, and helps you choose with artificial intelligence.",
        "search": "Search products",
        "signin": "Sign In",
        "account": "Account",
        "lang_top": "English",
        "lang_bot": "العربية",
        "other": "ar",
        "categories": "Categories",
        "nav": [
            ("Stores", "/en/stores/"),
            ("Smartphones", "/en/products/?" + q({"sort": "updated_at:desc", "subcategory": "Smartphones", "category": "Mobiles & Tablets"})),
            ("Tablets", "/en/products/?" + q({"sort": "updated_at:desc", "subcategory": "Tablets", "category": "Mobiles & Tablets"})),
            ("Laptops", "/en/products/?" + q({"sort": "updated_at:desc", "subcategory": "Laptops", "category": "Computers"})),
            ("Televisions", "/en/products/?" + q({"sort": "updated_at:desc", "subcategory": "Televisions", "category": "TVs & Projectors"})),
            ("Refrigerators", "/en/products/?" + q({"sort": "updated_at:desc", "subcategory": "Refrigerators", "category": "Large Appliances"})),
            ("Washers and Dryers", "/en/products/?" + q({"sort": "updated_at:desc", "subcategory": "Washers and Dryers", "category": "Large Appliances"})),
        ],
        "intel": "Rakhys Intelligence",
        "best": "Best Offers",
        "chips": [
            ("Smartphones", "Smartphones", True),
            ("Tablets", "Tablets", False),
            ("Laptops", "Laptops", False),
            ("Televisions", "Televisions", False),
            ("Refrigerators", "Refrigerators", False),
            ("Washers and Dryers", "Washers and Dryers", False),
        ],
        "corner": "Deals Corner For You",
        "clearance": "Up to 95% off | Clearance",
        "iphone": "Apple iPhone 18 Pro",
        "popular": "Popular Categories",
        "large": "Up to 80% off | Large Home Appliances",
        "small": "Up to 85% off | Small Home Appliances",
        "blurb": "Rakhys | The smartest app for comparing electronics prices in Saudi Arabia in one place. Track price changes and find the best real deals across the top stores: Amazon, Noon, Jarir and Extra, and save on every purchase.",
        "f_info": "Get to Know Us",
        "about": "About Us",
        "faq": "FAQ",
        "f_support": "Customer Support",
        "contact": "Contact Us",
        "f_shop": "Shop with Us",
        "deals": "Deals & Offers",
        "stores": "Stores",
        "f_app": "Download Our App",
        "dl_on": "Download on the",
        "get_on": "GET IT ON",
        "terms": "Terms & Conditions",
        "privacy": "Privacy Policy",
        "rights": "© 2026 NexuMind . All Rights Reserved.<br>Alaql Almutarabit Company For Information Technology.<br>C. R. No. 1009120875 | VAT ID 312608456100003",
        "products_word": "products",
        "ask": "Ask Rashed",
        "hello_name": "Rashed",
        "hello": "Hi, how can I help?",
        "login_title": "Sign in",
        "email": "Email",
        "password": "Password",
        "close": "Close",
        "home": "Home",
    },
}

CATS = [
    ("الجوالات والأجهزة اللوحية", "Mobiles & Tablets", "44734"),
    ("أجهزة الكمبيوتر", "Computers", "25139"),
    ("أجهزة المطبخ", "Kitchen Appliances", "23050"),
    ("الأجهزة الصغيرة", "Small Appliances", "14527"),
    ("الكاميرات والتصوير", "Cameras & Photography", "13663"),
    ("الصوتيات وسماعات الرأس", "Audio & Headphones", "13371"),
    ("أجهزة العناية الشخصية", "Personal Care Devices", "12616"),
    ("الأجهزة الكبيرة", "Large Appliances", "12305"),
    ("التقنيات القابلة للارتداء", "Wearable Technology", "7856"),
    ("الطابعات والماسحات", "Printers & Scanners", "5964"),
    ("أجهزة الشبكات", "Networking Devices", ""),
    ("الأجهزة الذكية", "Smart Devices", ""),
    ("إلكترونيات السيارات", "Car Electronics", ""),
    ("التنقل الكهربائي", "Electric Mobility", ""),
    ("الأدوات والطاقة", "Tools & Power", ""),
    ("التلفزيونات وأجهزة عرض", "TVs & Projectors", ""),
]

SUBS = [
    ("هواتف ذكية", "Smartphones", "12959"),
    ("أجهزة لوحية", "Tablets", ""),
    ("لابتوبات", "Laptops", "4075"),
    ("تلفزيونات", "Televisions", ""),
    ("حافظات وأغطية", "Cases & Covers", "9055"),
    ("سماعات الأذن والرأس", "Earbuds & Headphones", "7846"),
    ("لوحة المفاتيح والماوس", "Keyboards & Mouses", "6741"),
    ("شواحن وكابلات", "Chargers & Cables", "6273"),
    ("أجهزة الحلاقة والتشذيب", "Shaving & Trimming Devices", "6181"),
    ("واقيات الشاشة", "Screen Protectors", "5488"),
    ("أجهزة تكييف", "Air Conditioners", "5250"),
    ("ساعات ذكية", "Smartwatches", "4171"),
    ("ثلاجات", "Refrigerators", ""),
    ("غسالات ومجففات", "Washers and Dryers", ""),
    ("أفران ومواقد", "Ovens & Hobs", ""),
    ("غسالات صحون", "Dishwashers", ""),
    ("مكانس كهربائية", "Vacuums", ""),
    ("صانعات القهوة", "Coffee Makers", ""),
    ("كاويات وأجهزة البخار", "Irons & Steamers", ""),
    ("كاميرات مراقبة", "Surveillance Cameras", ""),
    ("كاميرات", "Cameras", ""),
]

BRANDS = [
    ("أبل", "Apple", "7206"), ("إتش بي", "HP", "5567"), ("سامسونج", "Samsung", "4530"),
    ("فيليبس", "Philips", "3553"), ("لينوفو", "Lenovo", "3238"), ("شاومي", "Xiaomi", "2810"),
    ("سوني", "Sony", "2384"), ("كانون", "Canon", "2140"), ("لوجيتك", "Logitech", "2055"),
    ("فون بلانيت", "Phone Planet", "1921"), ("ريلمي", "Realme", ""), ("أوكيتيل", "Oukitel", ""),
    ("هواوي", "Huawei", ""), ("هونر", "Honor", ""),
]

FAQ = {
    "ar": [
        ("ما هو راخص ولماذا استخدمه؟", "راخص هو أول منصة سعودية ذكية لمقارنة أسعار الأجهزة الإلكترونية باستخدام الذكاء الاصطناعي، يساعدك راخص على إيجاد أفضل سعر في ثوانٍ من بين مجموعة من المتاجر الموثوقة مثل: نون، وأمازون، وإكسترا، وجرير. ببساطة، راخص يوفر لك الوقت والمال عند اتخاذ قرار الشراء."),
        ("هل الأسعار في راخص دقيقة ومحدثة؟", "نعم، نقوم بتحديث الأسعار بشكل يومي من المتاجر الإلكترونية المعتمدة، لضمان أن المقارنات في راخص تعكس أحدث الأسعار والعروض المتاحة وقت البحث."),
        ("من أين يحصل راخص على بيانات الأسعار؟", "راخص يجمع بياناته مباشرة من المتاجر الإلكترونية الرسمية والموزعين المعتمدين في السعودية والخليج. تتم العملية بطريقة مؤتمتة عبر تقنيات الربط الذكي لضمان دقة ومصداقية الأسعار."),
        ("هل أستطيع الشراء مباشرة من راخص؟", "راخص لا يبيع المنتجات بنفسه. دوره أن يعرض لك أسعار وتوفر المنتجات من المتاجر الإلكترونية الموثوقة، لتقارن بينها وتختار العرض الأنسب لك، ثم تكمل عملية الشراء مباشرة من المتجر."),
        ("هل راخص مجاني أم مدفوع؟", "الخدمة الأساسية في راخص مجانية 100% للمستخدمين الأفراد، يمكنك البحث والمقارنة دون أي رسوم."),
        ("هل التطبيق متوفر على Android و iOS؟", "نعم، راخص متوفر كتطبيق على متجر App Store (iOS) و Google Play (Android)، بالإضافة إلى موقع إلكتروني متكامل وسهل الاستخدام."),
        ("هل يمكنني مقارنة المواصفات بين المنتجات؟", "بالطبع ، لا يقتصر راخص على مقارنة الأسعار فقط، بل يمكنك مقارنة المواصفات التقنية لتختار المنتج الأنسب لاحتياجاتك (مثل: الجوالات، والكاميرات، والشاشات، وغيرها)."),
        ("كيف يختلف راخص عن مواقع التسوق مثل نون وأمازون؟", "نون وأمازون هما متجران للبيع المباشر، بينما راخص هو أداة محايدة لمقارنة الأسعار، مهمته أن يعرض لك أين تجد أرخص سعر وأفضل عرض من بين جميع المتاجر، مما يوفر عليك عناء البحث يدويًا في كل موقع على حدة."),
    ],
    "en": [
        ("What is Rakhys and Why should I use it?", "Rakhys is the first smart Saudi platform for comparing electronics prices using artificial intelligence. It helps you find the best price in seconds from a group of trusted stores like Noon, Amazon, Extra, and Jarir. Simply put, Rakhys saves you time and money when you make a purchasing decision."),
        ("Are the prices on Rakhys accurate and up-to-date?", "Yes, we update prices daily from our approved online stores to ensure that the comparisons on Rakhys reflect the latest prices and offers available at the time of your search."),
        ("Where does Rakhys get its price data?", "Rakhys gathers its data directly from official online stores and certified distributors in Saudi Arabia and the Gulf. This process is automated using smart integration technologies to ensure the accuracy and reliability of the prices."),
        ("Can I buy directly from Rakhys?", "Rakhys does not sell products itself. Its role is to show you the prices and availability of products from trusted online stores, allowing you to compare them, choose the best offer for you, and then complete your purchase directly from the store."),
        ("Is Rakhys free or paid?", "The basic service on Rakhys is 100% free for individual users. You can search and compare without any fees."),
        ("Is the app available on Android and iOS?", "Yes, Rakhys is available as an app on the App Store (iOS) and Google Play (Android), in addition to a comprehensive and user-friendly website."),
        ("Can I compare specifications between products?", "Of course, Rakhys isn't limited to just comparing prices. You can also compare technical specifications to choose the product that best fits your needs (such as phones, cameras, or smart screens)."),
        ("How is Rakhys different from shopping sites like Noon and Amazon?", "Noon and Amazon are direct sales stores, while Rakhys is a neutral price comparison tool. Our job is to show you where to find the cheapest price and the best offer among all the stores, which saves you the hassle of manually searching each site individually."),
    ],
}


def layout(lang: str, title: str, body: str, desc: str | None = None) -> str:
    t = COPY[lang]
    other = t["other"]
    # preserve path when switching language: caller passes full pages, switch is path replace
    nav = "".join(f'<a href="{href}">{escape(label)}</a>' for label, href in t["nav"])
    cats = "".join(
        f'<a href="/{lang}/products/?{q({"category": en if lang=="en" else ar})}">{escape(en if lang=="en" else ar)}</a>'
        for ar, en, _count in CATS
    )
    return f'''<!DOCTYPE html>
<html lang="{lang}" dir="{t["dir"]}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)}</title>
  <meta name="description" content="{escape(desc or t["desc"])}">
  <meta property="og:title" content="{escape(title)}">
  <meta property="og:site_name" content="{'Rakhys' if lang=='en' else 'راخص'}">
  <meta property="og:image" content="/image/rakhys-og.png">
  <link rel="icon" href="/image/logo.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/css/styles.css">
</head>
<body>
<header class="site">
  <div class="topbar wrap">
    <a class="logo" href="/{lang}/" aria-label="Rakhys"><img src="/image/logo.svg" alt="Logo"></a>
    <form class="search" action="/{lang}/products/" method="get">
      <input name="q" type="search" placeholder="{escape(t["search"])}" aria-label="{escape(t["search"])}">
      <button type="submit" aria-label="{escape(t["search"])}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></button>
    </form>
    <div class="tools">
      <div class="lang">
        <span class="globe" aria-hidden="true">🌐</span>
        <a class="{'active' if lang=='ar' else ''}" href="#" data-switch="ar">العربية</a>
        <a class="{'active' if lang=='en' else ''}" href="#" data-switch="en">English</a>
      </div>
      <button class="account" type="button" data-login>
        <span class="avatar-ico" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#111" stroke-width="1.8"><circle cx="12" cy="8" r="3.2"/><path d="M5 19c1.4-3 3.8-4.5 7-4.5S17.6 16 19 19"/></svg>
        </span>
        <span><small>{escape(t["signin"])}</small><b>{escape(t["account"])}</b></span>
      </button>
    </div>
  </div>
  <nav class="navrow wrap" aria-label="Primary">
    <button class="catbtn" type="button">{escape(t["categories"])} ▾</button>
    <a href="/{lang}/stores/">{escape(t["stores"])}</a>
    {nav.replace(t["nav"][0][1] and f'<a href="{t["nav"][0][1]}">{escape(t["nav"][0][0])}</a>', '', 1) if False else ''}
    {"".join(f'<a href="{href}">{escape(label)}</a>' for label, href in t["nav"][1:])}
    <span class="sep"></span>
    <a href="https://intelligence.rakhys.com/" target="_blank" rel="noopener noreferrer">{escape(t["intel"])}</a>
  </nav>
  <div class="cat-menu" id="cat-menu">{cats}</div>
</header>
<main>{body}</main>
<footer class="site">
  <div class="wrap fgrid">
    <div>
      <a class="logo" href="/{lang}/"><img src="/image/logo-light.svg" alt="{'راخص' if lang=='ar' else 'Rakhys'}"></a>
      <p class="blurb">{escape(t["blurb"])}</p>
    </div>
    <div>
      <h3>{escape(t["f_info"])}</h3>
      <a href="/{lang}/about/">{escape(t["about"])}</a>
      <a href="/{lang}/faq/">{escape(t["faq"])}</a>
    </div>
    <div>
      <h3>{escape(t["f_support"])}</h3>
      <a href="/{lang}/contact/">{escape(t["contact"])}</a>
      <a class="ltr" href="tel:+966537733764">+966 537733764</a>
    </div>
    <div>
      <h3>{escape(t["f_shop"])}</h3>
      <a href="/{lang}/products/?sort=discount:desc">{escape(t["deals"])}</a>
      <a href="/{lang}/stores/">{escape(t["stores"])}</a>
    </div>
    <div>
      <h3>{escape(t["f_app"])}</h3>
      <div class="badges" style="justify-content:flex-start">
        <a class="badge-store" href="https://apps.apple.com/sa/app/rakhys/id6587583728" target="_blank" rel="noopener noreferrer"><span></span><span><small>{escape(t["dl_on"])}</small><b>App Store</b></span></a>
        <a class="badge-store" href="https://play.google.com/store/apps/details?id=com.nexumind.arkhass" target="_blank" rel="noopener noreferrer"><span>▶</span><span><small>{escape(t["get_on"])}</small><b>Google Play</b></span></a>
      </div>
    </div>
  </div>
  <div class="wrap fbottom">
    <div class="links">
      <a href="/{lang}/terms/">{escape(t["terms"])}</a>
      <a href="/{lang}/privacy/">{escape(t["privacy"])}</a>
    </div>
    <div class="socials">
      <a href="https://facebook.com/rakhyssa" target="_blank" rel="noopener noreferrer" aria-label="Facebook">f</a>
      <a href="https://x.com/rakhyssa" target="_blank" rel="noopener noreferrer" aria-label="X">𝕏</a>
      <a href="https://www.instagram.com/rakhyssa" target="_blank" rel="noopener noreferrer" aria-label="Instagram">ig</a>
      <a href="https://www.linkedin.com/showcase/rakhyssa" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">in</a>
      <a href="https://www.youtube.com/@Rakhyssa" target="_blank" rel="noopener noreferrer" aria-label="YouTube">▶</a>
      <a href="https://www.tiktok.com/@rakhyssa" target="_blank" rel="noopener noreferrer" aria-label="TikTok">♪</a>
      <a href="https://www.snapchat.com/@rakhys25" target="_blank" rel="noopener noreferrer" aria-label="Snapchat">👻</a>
    </div>
  </div>
  <p class="legal">{t["rights"]}</p>
</footer>
<div class="rashid" id="rashid">
  <div class="rashid-pop">
    <header><span>{escape(t["hello_name"])}</span><button type="button" data-rashid-close aria-label="Close">×</button></header>
    <p>{escape(t["hello"])}</p>
    <div class="rashid-panel" >
      <div class="rashid-log"></div>
      <form><input type="text" maxlength="240" aria-label="{escape(t["ask"])}"><button class="send" type="submit">{escape(t["ask"])}</button></form>
    </div>
  </div>
  <button class="rashid-avatar" type="button" aria-label="{escape(t["ask"])}">
    <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#f4efe6"/><path d="M10 30c6-14 38-14 44 0v6H10z" fill="#1b1b1b"/><circle cx="32" cy="36" r="12" fill="#f1c7a6"/><circle cx="27" cy="35" r="1.4" fill="#222"/><circle cx="37" cy="35" r="1.4" fill="#222"/><path d="M28 40c2 2 6 2 8 0" stroke="#222" fill="none"/></svg>
  </button>
  <button class="fab" type="button">{escape(t["ask"])}</button>
</div>
<div class="modal" id="login-modal">
  <form class="dialog" id="login-form" data-local>
    <h2>{escape(t["login_title"])}</h2>
    <label>{escape(t["email"])}<input type="email" required autocomplete="username"></label>
    <label>{escape(t["password"])}<input type="password" required autocomplete="current-password"></label>
    <button class="btn" type="submit">{escape(t["signin"])}</button>
    <button class="btn ghost" type="button" data-close>{escape(t["close"])}</button>
    <p class="note" id="login-note"></p>
  </form>
</div>
<script>
document.querySelectorAll("[data-switch]").forEach((a) => a.addEventListener("click", (e) => {{
  e.preventDefault();
  const next = a.getAttribute("data-switch");
  const path = location.pathname.replace(/^\\/(ar|en)(\\/|$)/, "/" + next + "/");
  location.href = path + location.search;
}}));
</script>
<script src="/js/app.js"></script>
</body>
</html>
'''


def write(rel: str, html: str) -> None:
    path = PUBLIC / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(html, encoding="utf-8")


def tile(href: str, img: str, label: str, mint: bool = False) -> str:
    cls = "tile mint" if mint else "tile"
    return f'<a class="{cls}" href="{href}"><img src="{img}" alt="{escape(label)}"><span>{escape(label)}</span></a>'


def home(lang: str, assets: dict, catalog: list[dict]) -> str:
    t = COPY[lang]
    deals = [p for p in catalog if p.get("featured")]
    chips = "".join(
        f'<a class="chip{" on" if on else ""}" href="/{lang}/products/?{q({"subcategory": sub})}">{escape(label)}</a>'
        for label, sub, on in t["chips"]
    )
    cards = "".join(card(p, lang) for p in deals)

    def prod(sub_ar: str, sub_en: str, extra: str = "") -> str:
        sub = sub_en if lang == "en" else sub_ar
        params = {"subcategory": sub}
        if extra:
            params["sort"] = "discount:desc"
        return f"/{lang}/products/?{q(params)}"

    clearance = [
        (assets["tileLaptop"], "لابتوبات", "Laptops", "لابتوبات", "Laptops"),
        (assets["tileTv"], "تلفزيونات", "TVs", "تلفزيونات", "Televisions"),
        (assets["tileTablet"], "أجهزة لوحية", "Tablets", "أجهزة لوحية", "Tablets"),
        (assets["tileCamera"], "كاميرات", "Cameras", "كاميرات", "Cameras"),
    ]
    popular = [
        (assets["popPhone"], "جوالات", "Mobiles", "هواتف ذكية", "Smartphones"),
        (assets["popTablet"], "أجهزة لوحية", "Tablets", "أجهزة لوحية", "Tablets"),
        (assets["popLaptop"], "لابتوبات", "Laptops", "لابتوبات", "Laptops"),
        (assets["popTv"], "تلفزيونات", "TVs", "تلفزيونات", "Televisions"),
        (assets["popFridge"], "ثلاجات", "Refrigerators", "ثلاجات", "Refrigerators"),
        (assets["popWasher"], "غسالات ومجففات", "Washers and Dryers", "غسالات ومجففات", "Washers and Dryers"),
    ]
    large = [
        (assets["bigFridge"], "ثلاجات", "Refrigerators", "ثلاجات", "Refrigerators"),
        (assets["bigWasher"], "غسالات ومجففات", "Washers and Dryers", "غسالات ومجففات", "Washers and Dryers"),
        (assets["bigOven"], "أفران ومواقد", "Ovens & Hobs", "أفران ومواقد", "Ovens & Hobs"),
        (assets["bigDish"], "غسالات صحون", "Dishwashers", "غسالات صحون", "Dishwashers"),
    ]
    small = [
        (assets["smallVac"], "مكانس كهربائية", "Vacuums", "مكانس كهربائية", "Vacuums"),
        (assets["smallCoffee"], "صانعات القهوة", "Coffee Makers", "صانعات القهوة", "Coffee Makers"),
        (assets["smallIron"], "كاويات وأجهزة البخار", "Irons & Steamers", "كاويات وأجهزة البخار", "Irons & Steamers"),
        (assets["smallCam"], "كاميرات مراقبة", "Surveillance Cameras", "كاميرات مراقبة", "Surveillance Cameras"),
    ]

    def tiles(rows, mint=False):
        html = []
        for img, ar, en, sub_ar, sub_en in rows:
            label = en if lang == "en" else ar
            html.append(tile(prod(sub_ar, sub_en, "discount"), img, label, mint))
        return "".join(html)

    iphone_q = q({"q": "iphone 18", "subcategory": "Smartphones" if lang == "en" else "هواتف ذكية"})
    body = f'''
    <h1 class="sr-only">{escape(t["title_home"])}</h1>
    <section class="hero"><div class="wrap" style="position:relative">
      <div class="slides">
        <a class="on" href="https://ebay.us/dirkDu?ref=rakhys.com" target="_blank" rel="noopener noreferrer"><img src="{assets["offer1"]}" alt="{'راخص offers' if lang=='ar' else 'Rakhys offers'}"></a>
        <a href="https://ebay.us/dirkDu?ref=rakhys.com" target="_blank" rel="noopener noreferrer"><img src="{assets["offer2"]}" alt="{'إيباي offers' if lang=='ar' else 'eBay offers'}"></a>
      </div>
      <button class="slide-btn prev" type="button" aria-label="Previous">‹</button>
      <button class="slide-btn next" type="button" aria-label="Next">›</button>
    </div></section>
    <section class="section"><div class="wrap">
      <h2>{escape(t["best"])}</h2>
      <div class="chips">{chips}</div>
      <div class="hscroll">{cards}</div>
    </div></section>
    <section class="section"><div class="wrap promo-row">
      <div class="promo-col">
        <h3>{escape(t["corner"])}</h3>
        <a class="banner wide" style="background-image:url('{assets["promoWide"]}')" href="https://amzn.to/4sGFUvJ" target="_blank" rel="noopener noreferrer" aria-label="{escape(t["corner"])}"></a>
        <div class="pair">
          <a class="banner wide" style="background-image:url('{assets["promoNoon"]}')" href="https://s.noon.com/6Fc5djrnfbM" target="_blank" rel="noopener noreferrer" aria-label="Noon"></a>
          <a class="banner wide" style="background-image:url('{assets["promoAli"]}')" href="https://s.click.aliexpress.com/e/_c35W5Fc1" target="_blank" rel="noopener noreferrer" aria-label="AliExpress"></a>
        </div>
      </div>
      <div class="promo-col">
        <h3>{escape(t["clearance"])}</h3>
        <div class="tilegrid">{tiles(clearance)}</div>
      </div>
      <div class="promo-col">
        <h3>{escape(t["iphone"])}</h3>
        <a class="banner tall" style="background-image:url('{assets["promoIphone"]}')" href="/{lang}/products/?{iphone_q}" aria-label="{escape(t["iphone"])}"></a>
      </div>
    </div></section>
    <section class="section"><div class="wrap">
      <h2>{escape(t["popular"])}</h2>
      <div class="six">{tiles(popular, True)}</div>
    </div></section>
    <section class="section"><div class="wrap">
      <h2>{escape(t["large"])}</h2>
      <div class="four">{tiles(large, True)}</div>
    </div></section>
    <section class="section"><div class="wrap">
      <h2>{escape(t["small"])}</h2>
      <div class="four">{tiles(small, True)}</div>
    </div></section>
    '''
    return layout(lang, t["title_home"], body, t["desc"])


def about(lang: str) -> str:
    if lang == "ar":
        title = "من نحن | راخص"
        body = '''
        <h1 class="page-title">من نحن</h1>
        <article class="prose">
          <h2>تعرف علينا</h2>
          <p>في راخص نؤمن أن اتخاذ قرار شراء الأجهزة الإلكترونية يجب أن يكون أذكى وأسرع. لذلك أنشأنا منصة سعودية مبتكرة لمقارنة أسعار الإلكترونيات من أشهر المتاجر الإلكترونية في السعودية والخليج، مثل: نون، وأمازون، وجرير، وإكسترا، وغيرها.</p>
          <h2>هدفنا</h2>
          <p>نساعدك على:</p>
          <ul>
            <li>العثور على أفضل العروض والخصومات.</li>
            <li>مقارنة الأسعار والمواصفات بدقة وشفافية.</li>
            <li>توفير الوقت والمال عبر جمع كل الخيارات في مكان واحد.</li>
          </ul>
          <p>راخص ليس مجرد موقع مقارنة أسعار، بل هو مساعد تسوق ذكي يعتمد على تقنيات الذكاء الاصطناعي ليقدم لك توصيات مخصصة وتجربة استخدام سهلة.</p>
          <h2>الميزات</h2>
          <ul>
            <li>كتالوج شامل للمنتجات مع تحديثات يومية للأسعار.</li>
            <li>واجهة مستخدام سلسة تجعل مقارنة المنتجات في غاية البساطة.</li>
            <li>مساعد تسوق ذكي يعتمد على الذكاء الاصطناعي لاقتراح أفضل الخيارات المناسبة لك.</li>
            <li>تغطية واسعة لأشهر المتاجر الإلكترونية في السعودية والخليج.</li>
          </ul>
        </article>'''
    else:
        title = "About Us | Rakhys"
        body = '''
        <h1 class="page-title">About Us</h1>
        <article class="prose">
          <h2>Get to Know Us</h2>
          <p>At Rakhys, we believe that making the decision to buy electronics should be smarter and faster. That's why we created an innovative Saudi platform to compare prices on electronics from the most popular online stores in Saudi Arabia and the Gulf, such as Noon, Amazon, Jarir, Extra, and many others.</p>
          <h2>Our Goal</h2>
          <p>Our goal is to help you:</p>
          <ul>
            <li>Find the best offers and discounts.</li>
            <li>Compare prices and specifications accurately and transparently.</li>
            <li>Save time and money by bringing all your options together in one place.</li>
          </ul>
          <p>Rakhys is more than just a price comparison site — it's a smart shopping assistant powered by AI, providing personalized recommendations and an effortless shopping experience.</p>
          <h2>Features</h2>
          <ul>
            <li>A comprehensive product catalog with daily price updates.</li>
            <li>A smooth user interface that makes comparing products incredibly simple.</li>
            <li>A smart shopping assistant powered by AI to suggest the best options for you.</li>
            <li>Wide coverage of the most popular online stores in Saudi Arabia and the Gulf.</li>
          </ul>
        </article>'''
    return layout(lang, title, body)


def contact(lang: str) -> str:
    if lang == "ar":
        title = "اتصل بنا | راخص"
        body = '''
        <h1 class="page-title">تواصل معنا</h1>
        <form class="form" data-local>
          <h2 style="margin:0">كيف يمكننا مساعدتك؟</h2>
          <p style="margin:0;color:#444">املأ النموذج وسيتواصل معك فريقنا.</p>
          <label>الاسم الكامل<input name="name" required placeholder="أدخل اسمك الكامل"></label>
          <label>البريد الإلكتروني<input type="email" name="email" required placeholder="أدخل بريدك الإلكتروني"></label>
          <label>رقم الجوال<input name="phone" placeholder="أدخل رقم جوالك (اختياري)"></label>
          <label>الرسالة<textarea name="message" required placeholder="أدخل رسالتك"></textarea></label>
          <button class="btn" type="submit">إرسال</button>
          <p class="note"></p>
        </form>'''
    else:
        title = "Contact Us | Rakhys"
        body = '''
        <h1 class="page-title">Contact Us</h1>
        <form class="form" data-local>
          <h2 style="margin:0">How can we help?</h2>
          <p style="margin:0;color:#444">Fill in the form and our team will reach out.</p>
          <label>Full Name<input name="name" required placeholder="Full Name"></label>
          <label>Email Address<input type="email" name="email" required placeholder="Email Address"></label>
          <label>Mobile Number<input name="phone" placeholder="Mobile Number"></label>
          <label>Message<textarea name="message" required placeholder="Message"></textarea></label>
          <button class="btn" type="submit">Send</button>
          <p class="note"></p>
        </form>'''
    return layout(lang, title, body)


def faq(lang: str) -> str:
    t = COPY[lang]
    lead = "اعثر على إجابات للأسئلة الأكثر شيوعاً حول استخدام راخص لمقارنة الأسعار والتسوق الذكي." if lang == "ar" else "Find answers to the most common questions about using Rakhys for price comparison and smart shopping."
    items = "".join(
        f'<div class="acc"><button type="button">{escape(q_)} <span class="pm">+</span></button><div class="a">{escape(a)}</div></div>'
        for q_, a in FAQ[lang]
    )
    title = "الأسئلة الشائعة | راخص" if lang == "ar" else "Frequently Asked Questions | Rakhys"
    body = f'<h1 class="page-title">{escape(t["faq"])}</h1><section class="faq"><p class="lead">{escape(lead)}</p>{items}</section>'
    return layout(lang, title, body)


def render_legal(text: str) -> str:
    blocks = re.split(r"\n\s*\n", text.strip())
    out = []
    for block in blocks:
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        if not lines:
            continue
        if len(lines) == 1 and re.match(r"^\d+[\.\)]", lines[0]):
            out.append(f"<h2>{escape(lines[0])}</h2>")
            continue
        if len(lines) > 1 and sum(len(ln) < 90 for ln in lines) >= len(lines) - 1 and not lines[0].endswith("."):
            # a heading plus short items, or a pure list
            if len(lines[0]) < 70 and lines[0].endswith(":"):
                out.append(f"<h2>{escape(lines[0])}</h2>")
                out.append("<ul>" + "".join(f"<li>{escape(ln)}</li>" for ln in lines[1:]) + "</ul>")
            elif all(len(ln) < 90 for ln in lines):
                out.append("<ul>" + "".join(f"<li>{escape(ln)}</li>" for ln in lines) + "</ul>")
            else:
                out.append("<p>" + " ".join(escape(ln) for ln in lines) + "</p>")
            continue
        out.append("<p>" + " ".join(escape(ln) for ln in lines) + "</p>")
    return "\n".join(out)


def legal(lang: str, kind: str) -> str:
    raw = (DATA / f"{kind}-{lang}.txt").read_text(encoding="utf-8")
    lines = raw.strip().splitlines()
    h1 = lines[0].strip() if lines else kind
    rest = "\n".join(lines[1:])
    title = f"{h1} | {'راخص' if lang=='ar' else 'Rakhys'}"
    body = f'<h1 class="page-title">{escape(h1)}</h1><article class="prose">{render_legal(rest)}</article>'
    return layout(lang, title, body)


def download_page(lang: str) -> str:
    if lang == "ar":
        title = "تحميل التطبيق | راخص"
        heading, text = "احصل على التطبيق", "يرجى فتح هذا الرابط على جهازك المحمول لتحميل التطبيق."
        dl, get = "تنزيل من", "احصل عليه من"
    else:
        title = "Download the App | Rakhys"
        heading, text = "Get the app", "Please open this link on your mobile device to download the app."
        dl, get = "Download on the", "GET IT ON"
    body = f'''<section class="download">
      <div>
        <img class="mark" src="/image/logo.svg" alt="Rakhys">
        <h2>{escape(heading)}</h2>
        <p>{escape(text)}</p>
        <div class="badges">
          <a class="badge-store" href="https://apps.apple.com/sa/app/rakhys/id6587583728" target="_blank" rel="noopener noreferrer"><span></span><span><small>{escape(dl)}</small><b>App Store</b></span></a>
          <a class="badge-store" href="https://play.google.com/store/apps/details?id=com.nexumind.arkhass" target="_blank" rel="noopener noreferrer"><span>▶</span><span><small>{escape(get)}</small><b>Google Play</b></span></a>
        </div>
      </div>
    </section>'''
    return layout(lang, title, body)


def stores_page(lang: str, stores: list[dict]) -> str:
    t = COPY[lang]
    cards = []
    for s in stores:
        name = s["en"] if lang == "en" else s["ar"]
        word = t["products_word"]
        href = f"/{lang}/products/?{q({'sort':'updated_at:desc','store': name})}"
        cards.append(
            f'<a class="store" href="{href}"><div class="logo"><img src="{s["image"]}" alt="{escape(name)} store"></div>'
            f'<figcaption><strong>{escape(name)}</strong><em>{s["count"]} {escape(word)}</em></figcaption></a>'
        )
    title = "المتاجر | راخص" if lang == "ar" else "Stores | Rakhys"
    body = f'<h1 class="sr-only">{escape(t["stores"])}</h1><section class="stores">{"".join(cards)}</section>'
    return layout(lang, title, body)


def checks(lang: str, key: str, rows) -> str:
    bits = []
    for ar, en, count in rows:
        label = en if lang == "en" else ar
        value = label
        count_html = f'<span class="count">{count}</span>' if count else ""
        bits.append(
            f'<label><span><input type="checkbox" data-filter="{key}" value="{escape(value)}"> {escape(label)}</span>{count_html}</label>'
        )
    return "\n".join(bits)


def products_page(lang: str, stores: list[dict]) -> str:
    t = COPY[lang]
    store_rows = [(s["ar"], s["en"], str(s["count"])) for s in stores[:12]]
    if lang == "ar":
        title = "المنتجات | راخص"
        labels = {
            "active": "التصفيات المفعلة",
            "none": "لا توجد تصفيات مفعلة",
            "clear": "مسح التصفيات",
            "sort": "ترتيب حسب",
            "price": "السعر",
            "min": "الحد الأدنى",
            "max": "الحد الأعلى",
            "go": "تطبيق",
            "main": "الأقسام الرئيسية",
            "sub": "الأقسام الفرعية",
            "brand": "العلامات التجارية",
            "store": "المتاجر",
        }
        sorts = [
            ("relevance", "الأكثر صلة"),
            ("price-asc", "الأقل سعرًا"),
            ("price-desc", "الأعلى سعرًا"),
            ("discount:desc", "أكبر توفير"),
            ("updated_at:desc", "المضاف حديثًا"),
        ]
    else:
        title = "Products | Rakhys"
        labels = {
            "active": "Active Filters",
            "none": "No active filters",
            "clear": "Clear Filters",
            "sort": "Sort By",
            "price": "Price",
            "min": "Min",
            "max": "Max",
            "go": "Go",
            "main": "Main Category",
            "sub": "Sub Category",
            "brand": "Brand",
            "store": "Store",
        }
        sorts = [
            ("relevance", "Most Relevant"),
            ("price-asc", "Lowest Price"),
            ("price-desc", "Highest Price"),
            ("discount:desc", "Biggest Saving"),
            ("updated_at:desc", "Newly Added"),
        ]
    options = "".join(f'<option value="{v}">{escape(l)}</option>' for v, l in sorts)
    body = f'''
    <div class="wrap">
      <div class="filter-bar">
        <div><strong>{escape(labels["active"])}</strong><div id="active-label">{escape(labels["none"])}</div></div>
        <button class="btn ghost" id="clear-filters" type="button">{escape(labels["clear"])}</button>
      </div>
      <div class="plist">
        <aside class="filters">
          <h3>{escape(labels["price"])}</h3>
          <div class="pricebox">
            <input id="min" inputmode="numeric" placeholder="{escape(labels["min"])}" aria-label="{escape(labels["min"])}">
            <input id="max" inputmode="numeric" placeholder="{escape(labels["max"])}" aria-label="{escape(labels["max"])}">
            <button class="btn" id="apply-price" type="button">{escape(labels["go"])}</button>
          </div>
          <h3>{escape(labels["main"])}</h3>
          <div class="checks">{checks(lang, "category", CATS)}</div>
          <h3>{escape(labels["sub"])}</h3>
          <div class="checks">{checks(lang, "subcategory", SUBS)}</div>
          <h3>{escape(labels["brand"])}</h3>
          <div class="checks">{checks(lang, "brand", BRANDS)}</div>
          <h3>{escape(labels["store"])}</h3>
          <div class="checks">{checks(lang, "store", store_rows)}</div>
        </aside>
        <div>
          <div class="toolbar">
            <div id="result-info"></div>
            <label>{escape(labels["sort"])} <select id="sort">{options}</select></label>
          </div>
          <div class="grid" id="product-grid"></div>
          <div class="pager" id="pager"></div>
        </div>
      </div>
    </div>'''
    # brand filter isn't in JS. Add brand matching by extending catalog and JS... I'll handle brand in app by adding it.
    return layout(lang, title, body)


def detail(lang: str, p: dict, catalog: list[dict], assets: dict) -> str:
    t = COPY[lang]
    name = p["en"] if lang == "en" else p["ar"]
    store = p["storeEn"] if lang == "en" else p["storeAr"]
    cat = p["categoryEn"] if lang == "en" else p["categoryAr"]
    sub = p["subEn"] if lang == "en" else p["subAr"]
    title = f"{name} | {'راخص' if lang=='ar' else 'Rakhys'}"
    images = p.get("gallery") or [p["image"]]
    thumbs = "".join(f'<img src="{src}" alt="Image {i+1}">' for i, src in enumerate(images))
    similar = [x for x in catalog if x["slug"] != p["slug"] and x.get("brandEn") == p.get("brandEn")][:8]
    if len(similar) < 4:
        similar = [x for x in catalog if x["slug"] != p["slug"]][:8]
    sim = "".join(card(x, lang) for x in similar)
    price_label = "Prices start from" if lang == "en" else "الأسعار تبدأ من"
    from_lbl = f"From {p['stores']} stores" if lang == "en" else f"من {p['stores']} متجر"
    best = "Best price" if lang == "en" else "أفضل سعر"
    tabs = ("Prices", "Price history", "Specifications") if lang == "en" else ("الأسعار", "تاريخ الأسعار", "المواصفات")
    sim_title = "Similar products" if lang == "en" else "منتجات مشابهة"
    history = ""
    if p["slug"].startswith("realme-c75-128gb-4gb-ram-purple"):
        if lang == "ar":
            history = '''<p>يعرض هذا القسم سجل تغيرات أسعار المنتج. يمكنك استخدامه لتتبع ارتفاع أو انخفاض الأسعار وتحديد الوقت المناسب للشراء.</p>
            <div class="stats"><div class="stat"><b>أقل سعر (آخر 6 أشهر)</b><div>763.57</div><small>علي اكسبرس - 2026/12/04</small></div>
            <div class="stat"><b>أقل سعر الآن</b><div>763.57</div><small>علي اكسبرس - 2026/12/06</small></div></div>'''
            specs = "<table><tr><th>اللون</th><td>4GB 128GB Green</td></tr></table>"
            offer_name = "[النسخة الروسية] هاتف ذكي Realme C75 NFC Helio G92 Max شرائح 45 وات شاحن 6.72 بوصة 90 هرتز كاميرا 50 ميجابكسل بطارية 5828 مللي أمبير في الساعة - realme Globals Store"
        else:
            history = '''<p>This section shows the product price history. Use it to see whether the price is rising or falling and when to buy.</p>
            <div class="stats"><div class="stat"><b>Lowest price (last 6 months)</b><div>763.57</div><small>AliExpress - 2026/12/04</small></div>
            <div class="stat"><b>Lowest price now</b><div>763.57</div><small>AliExpress - 2026/12/06</small></div></div>'''
            specs = "<table><tr><th>Color</th><td>4GB 128GB Green</td></tr></table>"
            offer_name = "[Russian version] Realme C75 NFC Helio G92 Max smartphone, 45W charging, 6.72-inch 90Hz, 50MP camera, 5828mAh battery - realme Globals Store"
    else:
        if lang == "ar":
            history = "<p>يعرض هذا القسم سجل تغيرات أسعار المنتج. يمكنك استخدامه لتتبع ارتفاع أو انخفاض الأسعار وتحديد الوقت المناسب للشراء.</p><p>الرسم البياني التفاعلي غير مضمّن في هذه النسخة المحلية.</p>"
            specs = "<p>لا توجد مواصفات متاحة.</p>"
        else:
            history = "<p>This section shows how the price changed over time so you can decide when to buy.</p><p>The interactive chart from the live site is not included in this local snapshot.</p>"
            specs = "<p>No specifications available.</p>"
        offer_name = name
    price_block = ""
    if p.get("price") is not None:
        price_block = f'<div class="best">{escape(best)}</div>{price_html(p.get("price"))}{price_html(p.get("was"), True)}'
    body = f'''<div class="wrap">
      <p class="crumbs"><a href="/{lang}/">{escape(t["home"])}</a> / <a href="/{lang}/products/?{q({"category": cat})}">{escape(cat)}</a> / <a href="/{lang}/products/?{q({"subcategory": sub})}">{escape(sub)}</a></p>
      <div class="detail">
        <div class="gallery">
          <img id="heroimg" class="heroimg" src="{images[0]}" alt="{escape(name)}">
          <div class="thumbs">{thumbs}</div>
        </div>
        <div>
          <h1 style="font-size:28px;margin:0 0 8px">{escape(name)}</h1>
          <p>{escape(from_lbl)}</p>
          <p>{escape(price_label)}</p>
          {price_html(p.get("price"))}
          <div class="tabs">
            <button type="button" class="on" data-tab="prices">{escape(tabs[0])}</button>
            <button type="button" data-tab="history">{escape(tabs[1])}</button>
            <button type="button" data-tab="specs">{escape(tabs[2])}</button>
          </div>
          <div class="panel on" id="tab-prices">
            <article class="offer">
              <div class="storeline"><img src="{p["badge"]}" alt=""><strong>{escape(store)}</strong></div>
              <p>{escape(offer_name)}</p>
              {price_block}
            </article>
          </div>
          <div class="panel" id="tab-history">{history}</div>
          <div class="panel" id="tab-specs">{specs}</div>
        </div>
      </div>
      <h2>{escape(sim_title)}</h2>
      <div class="hscroll">{sim}</div>
    </div>
    <script>
    document.querySelectorAll(".tabs button").forEach((btn) => btn.addEventListener("click", () => {{
      document.querySelectorAll(".tabs button").forEach((b) => b.classList.remove("on"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("on"));
      btn.classList.add("on");
      document.getElementById("tab-" + btn.dataset.tab).classList.add("on");
    }}));
    </script>'''
    return layout(lang, title, body)


def brand_of(name: str, slug: str) -> tuple[str, str]:
    low = (name + " " + slug).lower()
    if "huawei" in low or "هواوي" in name:
        return "هواوي", "Huawei"
    if "honor" in low or "هونر" in name:
        return "هونر", "Honor"
    if "realme" in low or "ريلمي" in name:
        return "ريلمي", "Realme"
    if "oukitel" in low or "أوكيتيل" in name:
        return "أوكيتيل", "Oukitel"
    return "", ""


def main() -> None:
    asset_paths = {}
    jobs = []
    for key, url in STATIC_ASSETS.items():
        dest = PUBLIC / "images" / "site" / f"{key}{ext_of(url)}"
        if key in {"logo", "logoLight", "logoPng", "og"}:
            dest = PUBLIC / "image" / f"{key}{ext_of(url)}"
            if key == "logo":
                dest = PUBLIC / "image" / "logo.svg"
            elif key == "logoLight":
                dest = PUBLIC / "image" / "logo-light.svg"
            elif key == "logoPng":
                dest = PUBLIC / "image" / "logo.png"
            elif key == "og":
                dest = PUBLIC / "image" / "rakhys-og.png"
        jobs.append((key, url, dest))

    raw_stores = json.loads((DATA / "en-stores.json").read_text(encoding="utf-8"))
    stores = []
    for i, row in enumerate(raw_stores):
        text = re.sub(r"\s+", " ", row["text"]).strip()
        m = re.match(r"(.+?)\s+([\d,]+)\s+products", text, re.I)
        en_name = m.group(1) if m else text
        count = int(m.group(2).replace(",", "")) if m else 0
        ar_name = AR_STORES[i] if i < len(AR_STORES) else en_name
        url = row["img"]
        dest = PUBLIC / "images" / "stores" / f"{i:02d}{ext_of(url)}"
        jobs.append((f"store-{i}", url, dest))
        stores.append({"ar": ar_name, "en": en_name, "count": count, "image": "", "url": url, "key": f"store-{i}"})

    raw_products = json.loads((DATA / "products.json").read_text(encoding="utf-8"))
    listing = []
    for item in raw_products["items"]:
        slug = item["href"].rstrip("/").split("/")[-1]
        if any(d[0] == slug for d in DEALS):
            continue
        listing.append(item)
        jobs.append((f"p-{slug}", item["img"], PUBLIC / "images" / "products" / f"{slug}{ext_of(item['img'])}"))

    for deal in DEALS:
        slug, _ar, _en, _price, _was, _disc, img, _bar, _ben = deal
        jobs.append((f"p-{slug}", img, PUBLIC / "images" / "products" / f"{slug}{ext_of(img)}"))
    for i, url in enumerate(C75_GALLERY):
        jobs.append((f"g75-{i}", url, PUBLIC / "images" / "products" / f"c75-{i}{ext_of(url)}"))

    resolved = {}
    with ThreadPoolExecutor(max_workers=12) as pool:
        futs = {pool.submit(fetch, url, dest): key for key, url, dest in jobs}
        for fut in as_completed(futs):
            key = futs[fut]
            resolved[key] = fut.result()

    for key in STATIC_ASSETS:
        asset_paths[key] = resolved[key]
    for s in stores:
        s["image"] = resolved[s["key"]]

    badge = asset_paths["badgeAli"]
    catalog = []
    for slug, ar, en, price, was, disc, _img, bar, ben in DEALS:
        catalog.append({
            "slug": slug, "ar": ar, "en": en, "price": price, "was": was, "discount": disc,
            "storeAr": "علي اكسبرس", "storeEn": "AliExpress", "stores": 1,
            "image": resolved[f"p-{slug}"], "badge": badge,
            "categoryAr": "الجوالات والأجهزة اللوحية", "categoryEn": "Mobiles & Tablets",
            "subAr": "هواتف ذكية", "subEn": "Smartphones",
            "brandAr": bar, "brandEn": ben, "featured": True,
        })
    gallery = [resolved[f"g75-{i}"] for i in range(len(C75_GALLERY))]
    for p in catalog:
        if p["slug"].startswith("realme-c75-128gb-4gb-ram-purple"):
            p["gallery"] = gallery

    featured = catalog
    catalog = []
    for item in listing:
        slug = item["href"].rstrip("/").split("/")[-1]
        ar = item.get("alt") or slug
        bar, ben = brand_of(ar, slug)
        catalog.append({
            "slug": slug, "ar": ar, "en": slug_title(slug), "price": None, "was": None, "discount": None,
            "storeAr": "علي اكسبرس", "storeEn": "AliExpress", "stores": 1,
            "image": resolved.get(f"p-{slug}", item["img"]), "badge": badge,
            "categoryAr": "الجوالات والأجهزة اللوحية", "categoryEn": "Mobiles & Tablets",
            "subAr": "هواتف ذكية", "subEn": "Smartphones",
            "brandAr": bar, "brandEn": ben,
        })
    catalog.extend(featured)

    (PUBLIC / "js").mkdir(parents=True, exist_ok=True)
    (PUBLIC / "js" / "catalog.json").write_text(json.dumps(catalog, ensure_ascii=False), encoding="utf-8")

    # Fix logo paths if keys renamed
    # fetch wrote exact dest names logo.svg etc. STATIC keys map to those dests.
    for lang in ("ar", "en"):
        write(f"{lang}/index.html", home(lang, asset_paths, catalog))
        write(f"{lang}/about/index.html", about(lang))
        write(f"{lang}/contact/index.html", contact(lang))
        write(f"{lang}/faq/index.html", faq(lang))
        write(f"{lang}/privacy/index.html", legal(lang, "privacy"))
        write(f"{lang}/terms/index.html", legal(lang, "terms"))
        write(f"{lang}/download/index.html", download_page(lang))
        write(f"{lang}/stores/index.html", stores_page(lang, stores))
        write(f"{lang}/products/index.html", products_page(lang, stores))
        for p in catalog:
            write(f"{lang}/products/{p['slug']}/index.html", detail(lang, p, catalog, asset_paths))
    print("pages ok", "products", len(catalog), "stores", len(stores))


if __name__ == "__main__":
    main()
