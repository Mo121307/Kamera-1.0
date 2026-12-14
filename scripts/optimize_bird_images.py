from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
IMG = ROOT / "img"

for source in sorted(ASSETS.glob("*.png")):
    target = source.with_suffix(".webp")
    if target.exists() and target.stat().st_mtime >= source.stat().st_mtime:
        continue
    with Image.open(source) as opened:
        image = ImageOps.exif_transpose(opened)
        if image.mode not in ("RGB", "RGBA"):
            image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
        image.save(target, "WEBP", quality=82, method=6)
    print(f"{source.name} -> {target.name}")

def app_icon(size: int) -> None:
    image = Image.new("RGB", (size, size), "#1F3A2E")
    draw = ImageDraw.Draw(image)
    scale = size / 512
    line = max(2, round(18 * scale))
    draw.ellipse((68*scale, 68*scale, 444*scale, 444*scale), outline="#557568", width=max(2, round(3*scale)))
    feather = [(142,360),(154,258),(205,174),(286,142),(366,130),(358,214),(310,274),(268,312),(222,342)]
    draw.polygon([(x*scale,y*scale) for x,y in feather], fill="#F0D28C")
    draw.line([(142*scale,360*scale),(366*scale,130*scale)], fill="#1F3A2E", width=line)
    draw.line([(208*scale,294*scale),(224*scale,226*scale),(281*scale,170*scale)], fill="#1F3A2E", width=max(2,round(7*scale)))
    draw.line([(362*scale,281*scale),(362*scale,347*scale)], fill="#F0D28C", width=max(2,round(15*scale)))
    draw.line([(329*scale,314*scale),(395*scale,314*scale)], fill="#F0D28C", width=max(2,round(15*scale)))
    image.save(IMG / f"app-icon-{size}.png", optimize=True)

IMG.mkdir(exist_ok=True)
app_icon(192)
app_icon(512)
