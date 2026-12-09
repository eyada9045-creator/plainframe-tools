# English page copy. One dict per page; the builder turns it into HTML.
PAGES = {
"home": dict(
    slug="", nav="Home", panel=False,
    title="Plainframe: image tools that run in your browser",
    desc="Compress, resize, crop and convert JPG, PNG and WebP, and convert HEIC or WebP files. All work happens in your browser, with no upload.",
    eyebrow="Image tools",
    h1="Six image tools that run on your device.",
    lede="Compress, resize, crop, convert, and turn HEIC or WebP files into JPG or PNG. The browser does the work with the Canvas API, so nothing is uploaded, nothing is stored, and no account is needed.",
),

"compress": dict(
    slug="compress", nav="Compress", panel=True,
    title="Compress JPG, PNG and WebP images without upload",
    desc="Lower the file size of JPG, PNG and WebP images with a quality slider or a target in KB. Works in the browser, 25 MB per file, 20 files at a time.",
    eyebrow="Compress",
    h1="Compress an image without uploading it",
    lede="Choose a quality level, or set the size you need in KB. The image is re-encoded in this tab and the original file in your folder is left as it was. JPG, PNG and WebP up to 25 MB, 20 files at a time.",
    steps=[
        "Add one or more files by dropping them on the panel, or press Choose files. Up to 20 at once.",
        "Keep Quality and move the slider, or choose Target size and type the KB you need.",
        "Press Compress files. Each image is processed on its own, in order.",
        "Read the original size, the new size and the percentage saved, then download the file you want.",
    ],
    faq=[
        ("Does compressing change the pixel dimensions?", "No. Width and height stay exactly the same. Only the encoding changes, and most of the file size sits there."),
        ("Where is the percentage saved?", "In the results list, next to each file. It compares the original size with the size of the new file."),
        ("Why is my PNG larger after compressing?", "PNG is lossless, so there is little to remove. Set Output format to WebP to get a smaller file, usually 25 to 60 per cent smaller for photographs."),
        ("Is the original file changed?", "No. The browser only reads the file you picked. The download is a new file with a new name, and the original stays as it was."),
    ],
),

"resize": dict(
    slug="resize", nav="Resize", panel=True,
    title="Resize an image to exact pixels or a percentage",
    desc="Set the width and height of a JPG, PNG or WebP image in pixels or percent. Aspect ratio locked by default, presets for common and social sizes.",
    eyebrow="Resize",
    h1="Resize an image to the exact size you need",
    lede="Type a width and height, or scale by percentage. The aspect ratio stays locked until you turn it off, so faces and shapes do not stretch. Presets cover common screen and social sizes. JPG, PNG and WebP up to 25 MB.",
    steps=[
        "Add a JPG, PNG or WebP file, up to 25 MB.",
        "Type the width and height in pixels, or choose a preset. Keep Lock ratio on to hold the shape.",
        "Switch to percent if you want the image scaled by a share of its current size.",
        "Press Resize, check the preview, then download the new file.",
    ],
    faq=[
        ("What happens if I turn the ratio lock off?", "The width and height become independent, and the image is stretched to fit the numbers you type. Use it only when you mean it."),
        ("Does resizing up make a photo sharper?", "No. A larger image cannot gain detail that was not there. Resizing up only spreads the same pixels over more space, so keep the original if you need it later."),
        ("Which preset should I choose?", "Pick the preset that matches where the image will appear, for example 1200 × 630 for a link preview or 1080 × 1080 for a square post."),
        ("Is the file format kept?", "Yes, unless you change the output format. Resizing never adds a new compression step of its own."),
    ],
),

"crop": dict(
    slug="crop", nav="Crop", panel=True,
    title="Crop an image to a ratio or by hand",
    desc="Crop a JPG, PNG or WebP image freely, or to 1:1, 4:5, 16:9 and 9:16. Drag the frame, watch the live preview, then download the result.",
    eyebrow="Crop",
    h1="Crop to a frame, or draw the frame yourself",
    lede="Drag the selection over the part you want to keep. Choose a fixed ratio when the image has to fit a square post, a story or a wide banner. The preview updates as you drag. JPG, PNG and WebP up to 25 MB.",
    steps=[
        "Add an image. It appears on the stage with a frame around the whole picture.",
        "Choose Free, or a ratio such as 1:1, 4:5, 16:9 or 9:16.",
        "Drag inside the frame to move it, or drag an edge or corner to change its size.",
        "Check the preview on the side, then press Crop and download the file.",
    ],
    faq=[
        ("Does cropping cut pixels or hide them?", "It removes them. The new file contains only the area inside the frame, at full resolution."),
        ("Can I crop and then resize in one pass?", "Not on this page. Crop here, then open the Resize tool with the new file. Two steps keep each change easy to check."),
        ("What does the ratio lock do?", "It keeps the frame at 1:1, 4:5, 16:9 or 9:16 while you drag, so the result fits that format without a second crop."),
        ("Is the original photo changed?", "No. The crop is written to a new file. Your original stays in your folder."),
    ],
),

"convert": dict(
    slug="convert", nav="Convert", panel=True,
    title="Convert JPG, PNG and WebP images in the browser",
    desc="Convert JPG to PNG, PNG to JPG, or any of the three to WebP. Quality control for lossy output, batch of 20 files, 25 MB each, in your browser.",
    eyebrow="Convert",
    h1="Convert between JPG, PNG and WebP",
    lede="Pick the output format and the files are re-encoded in this tab. JPG and WebP take a quality setting; PNG is lossless. Transparency is kept when you write PNG or WebP, and filled with white when you write JPG, which has no alpha channel. Up to 20 files of 25 MB.",
    steps=[
        "Add up to 20 JPG, PNG or WebP files.",
        "Choose the output format: JPG, PNG or WebP.",
        "Set the quality for JPG and WebP. The control is disabled for PNG, which needs no quality value.",
        "Press Convert, check each result, then download one file or the whole batch.",
    ],
    faq=[
        ("Which format should I choose?", "JPG for photographs that go to a printer or an old service, PNG for screenshots and images with text, WebP for the web because it is usually the smallest."),
        ("What happens to transparency in a JPG?", "JPG has no transparency, so see-through areas are filled with white. Convert to PNG or WebP if the background must stay clear."),
        ("Are the files converted one by one?", "Yes. They are processed in order, so a heavy file does not block the rest and you can see each result as it appears."),
        ("Does the tool keep the metadata?", "No. The canvas writes pixels only, so camera data such as GPS position and the original date is not copied into the new file."),
    ],
),

"heic": dict(
    slug="heic-to-jpg", nav="HEIC to JPG", panel=True, scripts=["/assets/vendor/libheif.js", "/assets/js/heic.js"],
    title="Convert iPhone HEIC to JPG or PNG on your device",
    desc="Turn iPhone HEIC and HEIF photos into JPG or PNG in your browser. Batch of 20 files, 25 MB each, quality control, orientation kept. No upload.",
    eyebrow="HEIC to JPG",
    h1="Turn iPhone HEIC photos into JPG or PNG",
    lede="iPhones save photos as HEIC, a format most websites and older programs do not open. This page reads those files in the browser with a decoder stored on this site, and writes JPG or PNG. The photo keeps its orientation. Up to 20 files of 25 MB.",
    steps=[
        "Add HEIC or HEIF files from your phone or computer, up to 20 at once.",
        "Choose JPG for small files that open anywhere, or PNG for a lossless copy.",
        "Set the quality. It applies to JPG only, because PNG is lossless.",
        "Press Convert, then download each photo. The original file is untouched.",
    ],
    faq=[
        ("Why do my photos not open in other programs?", "The iPhone saves photos as HEIC by default. Windows before 11, many websites and some older editors cannot read it. A JPG copy opens everywhere."),
        ("Does the decoder send my photo anywhere?", "No. The decoder file is part of this site and runs in the tab. The image data stays in memory on your device."),
        ("Is the photo orientation kept?", "Yes. The rotation stored in the HEIC file is applied, so a portrait photo stays upright instead of appearing on its side."),
        ("Does a JPG copy lose quality?", "A little, because JPG is lossy. The copy is made once from the decoded photo, so pick a quality of 90 or more if the photo matters."),
    ],
),

"webp": dict(
    slug="webp-to-jpg", nav="WebP to JPG", panel=True,
    title="Convert WebP to JPG or PNG, keep transparency",
    desc="Convert WebP images to JPG or PNG in your browser. Batches of 20 files, 25 MB each, transparency kept in PNG, quality control for JPG.",
    eyebrow="WebP to JPG",
    h1="Convert WebP images to JPG or PNG",
    lede="WebP is small on the web, but some programs and print services still ask for JPG or PNG. This page reads WebP in the browser and writes the format you choose. Choose PNG to keep a see-through background. Up to 20 files of 25 MB.",
    steps=[
        "Add one or more WebP files, up to 20 and 25 MB each.",
        "Choose JPG or PNG as the output.",
        "Set the quality if you chose JPG. PNG keeps every pixel and any transparency.",
        "Press Convert and download the results.",
    ],
    faq=[
        ("Will a transparent WebP stay transparent?", "Yes, if you choose PNG. JPG has no alpha channel, so a transparent background becomes white in a JPG."),
        ("Does the WebP stay animated?", "No. Only the first frame is decoded, because the canvas holds a single still image. Use the original file if the animation matters."),
        ("Is the JPG smaller than the WebP?", "Often it is larger, because WebP compresses better. Convert only when a program or a service needs JPG."),
        ("Can I convert many files at once?", "Yes, up to 20 files of 25 MB each, processed one after another in this tab."),
    ],
),

"privacy": dict(
    slug="privacy", nav="Privacy", panel=False,
    title="Privacy: your images never leave your device",
    desc="Plainframe processes every image in your browser. This page lists every request the site makes: its own files and the two Google Fonts hosts. No analytics.",
    eyebrow="Privacy",
    h1="Your images never leave your device",
    lede="Plainframe has no server that receives images. The browser reads the file you pick, works on it in memory, and writes a new file back to your disk. This page lists every network request the site makes, so you can check the claim yourself.",
),

"terms": dict(
    slug="terms", nav="Terms", panel=False,
    title="Terms for using Plainframe",
    desc="The terms for Plainframe: what the tools do, what they do not promise, the limits of each format, and how the site may change.",
    eyebrow="Terms",
    h1="Terms for using Plainframe",
    lede="Plainframe is a set of free browser tools. These terms say what you can expect from them and what you cannot. They are short because the site is small.",
),

"about": dict(
    slug="about", nav="About", panel=False,
    title="About Plainframe, a small image tool set",
    desc="Plainframe is a small independent set of image tools that run in the browser: what it does, why it works without a server, and the limits it keeps.",
    eyebrow="About",
    h1="A small set of tools, built to stay small",
    lede="Plainframe does six jobs with images and nothing else. There is no account, no upload, no dashboard and no plan to sell you. The tools run on the device that opens them.",
),

"contact": dict(
    slug="contact", nav="Contact", panel=False,
    title="Contact Plainframe: report a problem",
    desc="How to report a problem or suggest a change for the Plainframe image tools, and what to include so the report can be checked.",
    eyebrow="Contact",
    h1="Report a problem or suggest a change",
    lede="Plainframe has no support desk and no chat widget. One address reaches the person who maintains the site. A message with the details below can be checked and answered.",
),
}
