"""Generates the web app icons in public/ and assets/logo.png from assets/icon.png (needs Pillow).

Run after changing the app icon:  python3 scripts/make-web-icons.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'assets' / 'icon.png'
OUT = ROOT / 'public'
BACKGROUND = (15, 118, 110)  # #0F766E, the icon's background colour


def resized(size: int) -> Image.Image:
    return Image.open(SOURCE).convert('RGB').resize((size, size), Image.LANCZOS)


def maskable(size: int, scale: float = 0.72) -> Image.Image:
    """Android crops maskable icons to a circle (safe zone: 80 %), so the artwork gets padding."""
    canvas = Image.new('RGB', (size, size), BACKGROUND)
    inner = resized(round(size * scale))
    offset = (size - inner.width) // 2
    canvas.paste(inner, (offset, offset))
    return canvas


def main() -> None:
    (OUT / 'icons').mkdir(parents=True, exist_ok=True)
    resized(192).save(OUT / 'icons' / 'icon-192.png', optimize=True)
    resized(512).save(OUT / 'icons' / 'icon-512.png', optimize=True)
    maskable(512).save(OUT / 'icons' / 'maskable-512.png', optimize=True)
    resized(180).save(OUT / 'apple-touch-icon.png', optimize=True)
    # header logo on the start screen (48 pt, sharp up to 4x)
    resized(192).save(ROOT / 'assets' / 'logo.png', optimize=True)


if __name__ == '__main__':
    main()
