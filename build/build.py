#!/usr/bin/env python3
"""Builds every HTML page, the sitemap and robots.txt from the copy files.
Run from the repo root:  python3 build/build.py
The output is plain static HTML; the deploy needs no build step."""
import os, re, sys, html

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from content_en import PAGES as EN
from content_ar import PAGES as AR

BASE = "https://plainframe-tools.pages.dev"
ORDER = ["home", "compress", "resize", "crop", "convert", "heic", "webp",
         "privacy", "terms", "about", "contact"]
CSS_V = "c7b3e125"
ICON_V = "d4e1a0b7"  # bump when an icon file in /assets changes
IMG_V = "a3c7f210"  # bump when og-image.png changes

NAV = {
    "en": [("compress", "Compress"), ("resize", "Resize"), ("crop", "Crop"),
           ("convert", "Convert"), ("heic", "HEIC to JPG"), ("webp", "WebP to JPG")],
    "ar": [("compress", "ضغط"), ("resize", "المقاس"), ("crop", "قص"),
           ("convert", "تحويل"), ("heic", "HEIC"), ("webp", "WebP")],
}
NAV_ARIA = {"en": "Main", "ar": "التنقل الرئيسي"}
SKIP = {"en": "Skip to content", "ar": "انتقل إلى المحتوى"}
LANG_LABEL = {"en": "العربية", "ar": "English"}
FOOT_TITLE = {"en": ("Tools", "Site"), "ar": ("الأدوات", "الموقع")}
FOOT_TAGS = {"en": ("Compress", "Resize", "Crop", "Convert", "HEIC to JPG", "WebP to JPG",
                    "About", "Privacy", "Terms", "Contact"),
             "ar": ("ضغط", "المقاس", "قص", "تحويل", "HEIC إلى JPG", "WebP إلى JPG",
                    "عن الموقع", "الخصوصية", "الشروط", "تواصل")}
FOOT_LINE = {"en": "Image tools that run in your browser. Files never leave your device.",
             "ar": "أدوات صور تعمل في متصفحك. الملفات لا تغادر جهازك."}
FOOT_BASE = {"en": ("No accounts. No uploads. No analytics.", "© 2026 Plainframe"),
             "ar": ("بلا حسابات. بلا رفع. بلا أدوات تحليل.", "© 2026 Plainframe")}

BRAND_SVG = ('<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
             '<rect x="3.5" y="3.5" width="17" height="17"/>'
             '<rect x="9.5" y="9.5" width="5" height="5" fill="currentColor" stroke="none"/></svg>')
ARROW = ('<svg class="icon icon-sm icon-direction" viewBox="0 0 24 24" aria-hidden="true" '
         'focusable="false"><path d="M4 12h15"/><path d="M13 6l6 6-6 6"/></svg>')

ICONS = {
    "compress": '<path d="M9 3.5v5.5H3.5"/><path d="M15 3.5V9h5.5"/><path d="M9 20.5V15H3.5"/><path d="M15 20.5V15h5.5"/>',
    "resize": '<path d="M3.5 9V3.5H9"/><path d="M20.5 15v5.5H15"/><path d="M3.5 3.5L10 10"/><path d="M20.5 20.5L14 14"/>',
    "crop": '<path d="M6.5 3.5v11a3 3 0 0 0 3 3h11"/><path d="M3.5 6.5h11a3 3 0 0 1 3 3v11"/>',
    "convert": '<path d="M3.5 8.5h13"/><path d="M13 5l3.5 3.5L13 12"/><path d="M20.5 15.5h-13"/><path d="M11 12l-3.5 3.5L11 19"/>',
    "heic": '<path d="M4.5 8.5h3l1.2-2h6.6l1.2 2h3v10h-15z"/><circle cx="12" cy="13" r="3.2"/>',
    "webp": '<path d="M3.5 19.5l5-6 3.5 4 3-3.5 5.5 5.5z"/><circle cx="8.5" cy="7.5" r="1.6"/><path d="M20.5 4.5v15h-17v-15z"/>',
}
CARD_DESC = {
    "en": {
        "compress": "Lower the file size with a quality slider or a target in KB. Several files at once.",
        "resize": "Set an exact width and height in pixels or percent, with the aspect ratio locked by default.",
        "crop": "Free crop, or fixed 1:1, 4:5, 16:9 and 9:16 frames, with a live preview of the result.",
        "convert": "JPG, PNG and WebP in any direction, one file or a batch.",
        "heic": "iPhone HEIC and HEIF photos to JPG or PNG, with the orientation kept.",
        "webp": "WebP to JPG, or to PNG when the background must stay transparent.",
    },
    "ar": {
        "compress": "قلّل الحجم بمنزلق الجودة أو بحجم مستهدف بالكيلوبايت. عدة ملفات في المرة.",
        "resize": "حدّد العرض والارتفاع بالبكسل أو بالنسبة المئوية، مع تثبيت نسبة الأبعاد افتراضيًا.",
        "crop": "قص حر أو إطارات ثابتة 1:1 و4:5 و16:9 و9:16، مع معاينة مباشرة للناتج.",
        "convert": "JPG وPNG وWebP في أي اتجاه، ملف واحد أو دفعة.",
        "heic": "صور آيفون بصيغة HEIC وHEIF إلى JPG أو PNG، مع الحفاظ على الاتجاه.",
        "webp": "WebP إلى JPG، أو إلى PNG عند الحاجة إلى خلفية شفافة.",
    },
}
CARD_TITLE = {
    "en": {"heic": "HEIC to JPG", "webp": "WebP to JPG"},
    "ar": {"compress": "ضغط", "resize": "المقاس", "crop": "قص", "convert": "تحويل",
           "heic": "HEIC إلى JPG", "webp": "WebP إلى JPG"},
}
HOME_EXTRA = {
    "en": dict(
        heading="The tools",
        sub="Six tools, one page each.",
        heading_privacy="Your files stay on your device.",
        privacy="A photo is read from your disk, processed in memory and saved back to your disk. Nothing is sent to a server and nothing is stored. The Privacy page lists every request this site makes.",
        meta=["Formats: JPG, PNG, WebP, HEIC", "Limit: 25 MB per file, 20 files per batch",
              "Browsers: current Chrome, Firefox, Safari and Edge"],
        privacy_link="Privacy",
    ),
    "ar": dict(
        heading="الأدوات",
        sub="ست أدوات، لكل واحدة صفحتها.",
        heading_privacy="ملفاتك تبقى على جهازك.",
        privacy="تُقرأ الصورة من قرصك وتُعالج في الذاكرة وتُحفظ على قرصك. لا يُرسل شيء إلى خادم ولا يُخزَّن شيء. تسرد صفحة الخصوصية كل طلب يرسله هذا الموقع.",
        meta=["الصيغ: JPG وPNG وWebP وHEIC", "الحد: 25 ميغابايت للملف و20 ملفًا في الدفعة",
              "المتصفحات: Chrome وFirefox وSafari وEdge الحديثة"],
        privacy_link="الخصوصية",
    ),
}

STEPS_HEAD = {"en": "How to use it", "ar": "طريقة الاستخدام"}
FAQ_HEAD = {"en": "Questions", "ar": "أسئلة"}

PROSE = {"en": {}, "ar": {}}

PROSE["en"]["privacy"] = """
<h2>What happens to a file</h2>
<p>When you choose a file, the browser reads it from your disk into memory. The tool draws it on a canvas, makes the change you asked for, and encodes a new file. That new file is held in memory until you download it. No part of it is sent over the network.</p>
<h2>What the site loads</h2>
<p>These are the only network requests a page makes:</p>
<ul>
<li><strong>This site's own files</strong>, from plainframe-tools.pages.dev: the HTML page, one CSS file, one or two JavaScript files, the icons and, if you opened it, the link preview image.</li>
<li><strong>Google Fonts</strong>: fonts.googleapis.com serves the stylesheet, fonts.gstatic.com serves the font files (Inter and IBM Plex Sans Arabic). Google receives your IP address and browser details when the fonts load.</li>
<li><strong>The HEIC decoder</strong>, on the HEIC page only: a 2 MB JavaScript file from this site, which contains the decoder and its WebAssembly code. No other page loads it.</li>
</ul>
<h2>What the site does not do</h2>
<ul>
<li>No image is uploaded. There is no server that accepts images.</li>
<li>No analytics, no tracking pixels, no advertising and no cookies.</li>
<li>No account, no sign-in and no profile. The site cannot tell who you are.</li>
<li>Nothing you process is stored on a server, because it never reaches one.</li>
</ul>
<h2>Your browser's own records</h2>
<p>The browser keeps its history, cache and downloads in the usual way. Those records are on your device and Plainframe does not see them.</p>
<h2>Removing the fonts request</h2>
<p>If you block requests to Google Fonts, the pages fall back to the system font. The tools keep working. A browser extension that blocks third-party requests is enough.</p>
"""

PROSE["en"]["terms"] = """
<h2>What the tools do</h2>
<p>Each tool reads the file you choose, changes it in the browser, and offers a new file to download. The tools are free to use, for personal or commercial work, with no account and no attribution.</p>
<h2>What is not promised</h2>
<ul>
<li>No guarantee that a result suits a particular purpose. Check the output before you rely on it, especially for print, legal or archival use.</li>
<li>No guarantee of availability. The site may be offline, change or stop.</li>
<li>No recovery service. Because files never reach a server, there is no copy to restore if you lose one.</li>
</ul>
<h2>Your responsibility</h2>
<p>You need the right to use the images you process. Do not use the tools to break a law or to take away the rights of a photographer or an owner.</p>
<h2>Limits of the formats</h2>
<p>JPG is lossy, so each save removes some detail. PNG is lossless and usually larger. WebP compresses well but not every program opens it. A HEIC photo loses a little quality when it becomes a JPG, and an animated WebP keeps only its first frame in these tools.</p>
<h2>Changes to these terms</h2>
<p>These terms may change with the site. The date below shows the last edit.</p>
<p class="note">Last edited: 9 December 2026.</p>
"""

PROSE["en"]["about"] = """
<h2>What it is</h2>
<p>Plainframe is six tools for everyday image work: compress, resize, crop, convert, HEIC to JPG, and WebP to JPG. Each one has its own page and does one job.</p>
<h2>Why it runs in the browser</h2>
<p>The Canvas API and a WebAssembly decoder do everything a small server would do, on the machine that opens the page. That choice keeps your files private, removes upload time, and means the site costs almost nothing to run, which is why there is no account and no price.</p>
<h2>What it does not do</h2>
<p>There is no editor, no filter set, no cloud album and no batch pipeline. Images are handled one job at a time, with a limit of 25 MB per file and 20 files per batch. Very large images, above 12000 pixels on a side, are beyond what a browser canvas handles well.</p>
<h2>Who makes it</h2>
<p>A small independent project. The site has no staff, no investors and no advertising. Messages go to one address on the Contact page.</p>
"""

PROSE["en"]["contact"] = """
<h2>Where to write</h2>
<p>Send a message to the address below. It is a placeholder that must be replaced before launch, and it does not receive mail yet.</p>
<p class="contact-block"><a class="contact-email" href="mailto:hello@plainframe.example">hello@plainframe.example</a> <span class="placeholder-tag">Placeholder address</span></p>
<h2>What to include in a problem report</h2>
<ul>
<li>The tool you used, for example Compress or HEIC to JPG.</li>
<li>The file type, its size and its pixel dimensions. Do not send the photo itself unless asked.</li>
<li>Your browser and version, and your operating system.</li>
<li>What you expected, what happened, and the exact message you saw.</li>
</ul>
<h2>What can be fixed</h2>
<p>Problems with the site's own code, unclear text and wrong limits can be fixed. A file that the browser cannot decode, a damaged photo, or a format the browser does not support is outside what the page can change.</p>
<h2>Reply time</h2>
<p>There is no support desk and no promise of a fast reply. Messages are read in order.</p>
"""

PROSE["ar"]["privacy"] = """
<h2>ما يحدث للملف</h2>
<p>عندما تختار ملفًا، يقرأه المتصفح من قرصك إلى الذاكرة. ترسمه الأداة على لوحة Canvas، وتجري التغيير الذي طلبته، وترمّز ملفًا جديدًا يبقى في الذاكرة حتى تنزّله. لا يُرسل أي جزء منه عبر الشبكة.</p>
<h2>ما يحمّله الموقع</h2>
<p>هذه هي طلبات الشبكة الوحيدة التي ترسلها الصفحة:</p>
<ul>
<li><strong>ملفات الموقع نفسه</strong> من plainframe-tools.pages.dev: صفحة HTML، وملف تنسيق واحد، وملف أو ملفان JavaScript، والأيقونات، وصورة معاينة الرابط إن فتحتها.</li>
<li><strong>خطوط Google</strong>: يقدّم fonts.googleapis.com ملف التنسيق، ويقدّم fonts.gstatic.com ملفات الخطوط (Inter وIBM Plex Sans Arabic). تتلقى Google عنوان IP الخاص بك وتفاصيل المتصفح عند تحميل الخطوط.</li>
<li><strong>ملف فك ترميز HEIC</strong> في صفحة HEIC وحدها: ملف JavaScript بحجم 2 ميغابايت من هذا الموقع، يحتوي على فك الترميز وشيفرة WebAssembly. لا تحمّله أي صفحة أخرى.</li>
</ul>
<h2>ما لا يفعله الموقع</h2>
<ul>
<li>لا تُرفع أي صورة. لا يوجد خادم يستقبل الصور.</li>
<li>لا أدوات تحليل ولا صور تتبع ولا إعلانات ولا ملفات تعريف ارتباط.</li>
<li>لا حساب ولا تسجيل دخول ولا ملف شخصي. لا يستطيع الموقع معرفة من أنت.</li>
<li>لا يُخزَّن أي شيء تعالجه على خادم، لأنه لا يصل إلى خادم أصلًا.</li>
</ul>
<h2>سجلات المتصفح</h2>
<p>يحتفظ المتصفح بسجله وذاكرته الموقتة وتنزيلاته بالطريقة المعتادة. هذه السجلات على جهازك ولا يراها Plainframe.</p>
<h2>منع طلب الخطوط</h2>
<p>إذا منعت الطلبات إلى Google Fonts، تستخدم الصفحات خط النظام، وتستمر الأدوات في العمل. يكفي إضافة في المتصفح تمنع طلبات الطرف الثالث.</p>
"""

PROSE["ar"]["terms"] = """
<h2>ما تفعله الأدوات</h2>
<p>تقرأ كل أداة الملف الذي تختاره، وتغيّره في المتصفح، وتعرض ملفًا جديدًا للتنزيل. الأدوات مجانية للاستخدام الشخصي أو التجاري، بلا حساب وبلا ذكر للمصدر.</p>
<h2>ما لا نضمنه</h2>
<ul>
<li>لا ضمان أن الناتج يناسب غرضًا معينًا. راجع الناتج قبل الاعتماد عليه، خصوصًا في الطباعة أو الاستخدام القانوني أو الأرشفة.</li>
<li>لا ضمان باستمرار العمل. قد يتوقف الموقع أو يتغير أو يُغلق.</li>
<li>لا خدمة استعادة. الملفات لا تصل إلى خادم، فلا توجد نسخة يمكن استرجاعها إن فُقد ملف.</li>
</ul>
<h2>مسؤوليتك</h2>
<p>تحتاج إلى حق استخدام الصور التي تعالجها. لا تستخدم الأدوات لمخالفة قانون أو لانتهاك حقوق مصوّر أو مالك.</p>
<h2>حدود الصيغ</h2>
<p>صيغة JPG تفقد بعض البيانات، فكل حفظ يزيل بعض التفاصيل. PNG بلا فقدان وهي أكبر عادة. WebP تضغط جيدًا لكن لا يفتحها كل برنامج. صورة HEIC تفقد قليلًا من الجودة عندما تصبح JPG، وصورة WebP المتحركة تحتفظ بالإطار الأول فقط في هذه الأدوات.</p>
<h2>تغيير هذه الشروط</h2>
<p>قد تتغير هذه الشروط مع الموقع. يبيّن التاريخ أدناه آخر تعديل.</p>
<p class="note">آخر تعديل: 9 كانون الأول (ديسمبر) 2026.</p>
"""

PROSE["ar"]["about"] = """
<h2>ما هو الموقع</h2>
<p>Plainframe ست أدوات لعمل الصور اليومي: ضغط، وتغيير مقاس، وقص، وتحويل، وHEIC إلى JPG، وWebP إلى JPG. لكل أداة صفحتها وتؤدي مهمة واحدة.</p>
<h2>لماذا يعمل داخل المتصفح</h2>
<p>تؤدي واجهة Canvas ووحدة فك ترميز WebAssembly ما يؤديه خادم صغير، على الجهاز الذي يفتح الصفحة. يحافظ هذا الاختيار على خصوصية ملفاتك، ويلغي وقت الرفع، ويجعل تكلفة تشغيل الموقع قليلة جدًا، وهذا سبب غياب الحساب والسعر.</p>
<h2>ما لا يفعله</h2>
<p>لا محرر صور ولا مجموعة مرشحات ولا ألبوم سحابي ولا خط معالجة آلي. تُعالج الصور مهمة واحدة في المرة، بحد أقصى 25 ميغابايت للملف و20 ملفًا في الدفعة. الصور الضخمة التي تتجاوز 12000 بكسل في أحد الجانبين خارج ما تتعامل معه لوحة Canvas جيدًا.</p>
<h2>من يصنعه</h2>
<p>مشروع مستقل صغير. لا موظفين ولا مستثمرين ولا إعلانات. تصل الرسائل إلى عنوان واحد في صفحة التواصل.</p>
"""

PROSE["ar"]["contact"] = """
<h2>أين تكتب</h2>
<p>أرسل رسالة إلى العنوان أدناه. وهو عنوان مؤقت يجب استبداله قبل الإطلاق، ولا يستقبل بريدًا بعد.</p>
<p class="contact-block"><a class="contact-email" href="mailto:hello@plainframe.example">hello@plainframe.example</a> <span class="placeholder-tag">عنوان مؤقت</span></p>
<h2>ما تكتبه في تقرير المشكلة</h2>
<ul>
<li>الأداة التي استخدمتها، مثل ضغط أو HEIC إلى JPG.</li>
<li>نوع الملف وحجمه وأبعاده بالبكسل. لا ترسل الصورة نفسها إلا إذا طُلب منك ذلك.</li>
<li>المتصفح وإصداره، ونظام التشغيل.</li>
<li>ما توقعته، وما حدث، ونص الرسالة التي ظهرت لك.</li>
</ul>
<h2>ما يمكن إصلاحه</h2>
<p>يمكن إصلاح الأخطاء في شيفرة الموقع، والنصوص غير الواضحة، والحدود غير الصحيحة. أما الملف الذي لا يستطيع المتصفح فك ترميزه، أو الصورة التالفة، أو الصيغة غير المدعومة، فخارج ما تستطيع الصفحة تغييره.</p>
<h2>وقت الرد</h2>
<p>لا يوجد مكتب دعم ولا وعد برد سريع. تُقرأ الرسائل بالترتيب.</p>
"""


def head(path, p, lang, alt_lang):
    url = BASE + ("/" + path + "/" if path else "/")
    if lang == "ar":
        url = BASE + "/ar/" + (path + "/" if path else "")
    ar_url = BASE + "/ar/" + (path + "/" if path else "")
    en_url = BASE + "/" + (path + "/" if path else "")
    scripts = "".join('\n  <script src="%s?v=%s" defer></script>' % (s, CSS_V) for s in script_list(p))
    # The other language of this same page.
    tail = path + "/" if path else ""
    switch_url = "/" + tail if lang == "ar" else "/ar/" + tail
    return f"""<!doctype html>
<html lang="{lang}" dir="{'rtl' if lang == 'ar' else 'ltr'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(p['title'])}</title>
  <meta name="description" content="{html.escape(p['desc'])}">
  <link rel="canonical" href="{url}">
  <link rel="alternate" hreflang="en" href="{en_url}">
  <link rel="alternate" hreflang="ar" href="{ar_url}">
  <link rel="alternate" hreflang="x-default" href="{en_url}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Plainframe">
  <meta property="og:title" content="{html.escape(p['title'])}">
  <meta property="og:description" content="{html.escape(p['desc'])}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{BASE}/assets/og-image.png?v={IMG_V}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:locale" content="{'ar_AR' if lang == 'ar' else 'en_GB'}">
  <meta property="og:locale:alternate" content="{'en_GB' if lang == 'ar' else 'ar_AR'}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{html.escape(p['title'])}">
  <meta name="twitter:description" content="{html.escape(p['desc'])}">
  <meta name="twitter:image" content="{BASE}/assets/og-image.png?v={IMG_V}">
  <meta name="theme-color" content="#FAFAF8" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0E0F0D" media="(prefers-color-scheme: dark)">
  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" href="/assets/favicon.svg?v={ICON_V}" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v={ICON_V}">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap">
  <link rel="stylesheet" href="/assets/css/style.css?v={CSS_V}">{scripts}
</head>
<body>
  <a class="skip-link" href="#main">{SKIP[lang]}</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/{'ar/' if lang == 'ar' else ''}">
        {BRAND_SVG}
        <span>Plainframe</span>
      </a>
      <nav class="site-nav" aria-label="{NAV_ARIA[lang]}">
        {nav_links(lang, path)}
      </nav>
      <a class="lang-switch" href="{switch_url}" hreflang="{alt_lang}" lang="{alt_lang}">{LANG_LABEL[lang]}</a>
    </div>
  </header>
"""


TOOL_SCRIPT = {
    "compress": ["/assets/js/compress.js"],
    "resize": ["/assets/js/resize.js"],
    "crop": ["/assets/js/crop.js"],
    "convert": ["/assets/js/convert.js"],
    "heic-to-jpg": ["/assets/vendor/libheif.js", "/assets/js/heic.js"],
    "webp-to-jpg": ["/assets/js/webp.js"],
}


def script_list(p):
    if not p.get("panel"):
        return []
    return ["/assets/js/shared.js"] + TOOL_SCRIPT[p["slug"]]


def nav_links(lang, path):
    out = []
    for key, label in NAV[lang]:
        slug = EN[key]["slug"]
        cur = ' aria-current="page"' if path == slug and path else ""
        if not path and key == "home":
            cur = ' aria-current="page"'
        out.append('<a href="/%s%s/"%s>%s</a>' % ('ar/' if lang == "ar" else "", slug, cur, label))
    return "\n        ".join(out)


def footer(lang):
    tools, site = FOOT_TITLE[lang]
    labels = FOOT_TAGS[lang]
    tool_items = "".join('<li><a href="/%s%s/">%s</a></li>' % ('ar/' if lang == "ar" else "", EN[k]["slug"], labels[i])
                         for i, k in enumerate(["compress", "resize", "crop", "convert", "heic", "webp"]))
    site_items = "".join('<li><a href="/%s%s/">%s</a></li>' % ('ar/' if lang == "ar" else "", EN[k]["slug"], labels[6 + i])
                         for i, k in enumerate(["about", "privacy", "terms", "contact"]))
    base_note, copy = FOOT_BASE[lang]
    return f"""  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div class="footer-about">
        <a class="brand" href="/{'ar/' if lang == 'ar' else ''}">
          {BRAND_SVG}
          <span>Plainframe</span>
        </a>
        <p>{FOOT_LINE[lang]}</p>
      </div>
      <div>
        <h2 class="footer-title">{tools}</h2>
        <ul class="footer-list">{tool_items}</ul>
      </div>
      <div>
        <h2 class="footer-title">{site}</h2>
        <ul class="footer-list">{site_items}</ul>
      </div>
    </div>
    <div class="wrap footer-base">
      <p dir="ltr">{copy}</p>
      <p>{base_note}</p>
    </div>
  </footer>
</body>
</html>
"""


def tool_panel(key, lang):
    folder = os.path.join(HERE, "panels", "ar") if lang == "ar" else os.path.join(HERE, "panels")
    path = os.path.join(folder, key + ".html")
    with open(path, encoding="utf-8") as f:
        return f.read()


def home_body(p, lang):
    x = HOME_EXTRA[lang]
    cards = []
    for i, key in enumerate(["compress", "resize", "crop", "convert", "heic", "webp"], 1):
        title = CARD_TITLE[lang].get(key, key.capitalize())
        cards.append(f"""          <li>
            <a class="tool-card" href="/{'ar/' if lang == 'ar' else ''}{EN[key]['slug']}/">
              <span class="card-top">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{ICONS[key]}</svg>
                <span class="card-index">{i:02d}</span>
              </span>
              <h3 class="card-title">{title}</h3>
              <p class="card-desc">{CARD_DESC[lang][key]}</p>
              <span class="card-link">{'افتح الأداة' if lang == 'ar' else 'Open the tool'} {ARROW}</span>
            </a>
          </li>""")
    meta = "".join("\n          <li>%s</li>" % m for m in x["meta"])
    return f"""    <div class="wrap">
      <section class="hero">
        <p class="eyebrow">{p['eyebrow']}</p>
        <h1>{p['h1']}</h1>
        <p class="lede">{p['lede']}</p>
        <ul class="meta-row">{meta}
        </ul>
      </section>

      <section class="section" aria-labelledby="tools-heading">
        <div class="section-head">
          <h2 id="tools-heading">{x['heading']}</h2>
          <p>{x['sub']}</p>
        </div>
        <ul class="tool-grid">
{chr(10).join(cards)}
        </ul>
      </section>

      <section class="band" aria-labelledby="privacy-heading">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5l7 2.5v5.5c0 4-2.8 6.9-7 8.2-4.2-1.3-7-4.2-7-8.2V6l7-2.5Z"/><path d="M9.2 12l2 2 3.6-3.8"/></svg>
        <div>
          <h2 id="privacy-heading">{x['heading_privacy']}</h2>
          <p>{x['privacy']}</p>
          <p><a href="/{'ar/' if lang == 'ar' else ''}privacy/">{x['privacy_link']}</a></p>
        </div>
      </section>
    </div>
"""


def tool_body(p, lang):
    steps = "".join("\n          <li>%s</li>" % s for s in p["steps"])
    faq = "".join("""
          <details>
            <summary>%s</summary>
            <div class="faq-body"><p>%s</p></div>
          </details>""" % qa for qa in p["faq"])
    return f"""    <div class="wrap">
      <div class="page-head">
        <p class="eyebrow">{p['eyebrow']}</p>
        <h1>{p['h1']}</h1>
        <p class="lede">{p['lede']}</p>
      </div>
{tool_panel(p['slug'], lang)}
      <section class="section" aria-labelledby="steps-heading">
        <div class="section-head">
          <h2 id="steps-heading">{STEPS_HEAD[lang]}</h2>
        </div>
        <ol class="steps">{steps}
        </ol>
      </section>
      <section class="section" aria-labelledby="faq-heading">
        <div class="section-head">
          <h2 id="faq-heading">{FAQ_HEAD[lang]}</h2>
        </div>
        <div class="faq">{faq}
        </div>
      </section>
    </div>
"""


def prose_body(p, lang):
    return f"""    <div class="wrap">
      <div class="page-head">
        <p class="eyebrow">{p['eyebrow']}</p>
        <h1>{p['h1']}</h1>
        <p class="lede">{p['lede']}</p>
      </div>
      <div class="prose">
{PROSE[lang][p['slug']]}
      </div>
    </div>
"""


def write(path, text):
    out = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(text)


def build_lang(lang, PAGES):
    other = "ar" if lang == "en" else "en"
    for key in ORDER:
        p = PAGES[key]
        slug = p["slug"]
        if key == "home":
            body = home_body(p, lang)
        elif key in ("privacy", "terms", "about", "contact"):
            body = prose_body(p, lang)
        else:
            body = tool_body(p, lang)
        page = head(slug, p, lang, other) + "  <main id=\"main\">\n" + body + "  </main>\n" + footer(lang)
        path = ("ar/" if lang == "ar" else "") + (slug + "/" if slug else "") + "index.html"
        write(path, page)
        # keep the copy in step for the sitemap
        p["_path"] = path


def sitemap():
    rows = []
    for key in ORDER:
        path = EN[key]["slug"]
        en_url = BASE + "/" + (path + "/" if path else "")
        ar_url = BASE + "/ar/" + (path + "/" if path else "")
        for u in (en_url, ar_url):
            rows.append(f"""  <url>
    <loc>{u}</loc>
    <lastmod>2026-12-09</lastmod>
    <xhtml:link rel="alternate" hreflang="en" href="{en_url}"/>
    <xhtml:link rel="alternate" hreflang="ar" href="{ar_url}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="{en_url}"/>
  </url>""")
    write("sitemap.xml", """<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
""" + "\n".join(rows) + "\n</urlset>\n")
    write("robots.txt", f"User-agent: *\nAllow: /\n\nSitemap: {BASE}/sitemap.xml\n")


build_lang("en", EN)
build_lang("ar", AR)
sitemap()
print("built", len(ORDER) * 2, "pages")
