"""Cut the three spool winding atlases into one small picture per fill level or view.

The card must never use one large atlas as a CSS background and mask: decoded, the turn atlas took 46 MB
and the face one 38 MB, and iOS reloaded the page (1.8.1).

Usage (needs Pillow):  python3 tools/split_spools.py <folder with the atlases> <output folder>
The source atlases spool-turn.webp, spool-face.webp and spool-edge.webp are in git at tag v1.8.0:
    git show v1.8.0:custom_components/bambu_filament_organiser/frontend/spool-turn.webp > <folder>/spool-turn.webp

Every output holds the shading above the gloss. Run it on the original atlases only, the result is lossy.
"""
import sys
from pathlib import Path

from PIL import Image


def split(src: Path, out: Path, name: str, cols: int, rows: int, levels: dict) -> None:
    """`levels` maps a level to the (column, row) of its shading and gloss blocks, `width` tiles wide."""
    with Image.open(src / f"{name}.webp") as atlas:
        atlas = atlas.convert("RGBA")
        w, h = atlas.width // cols, atlas.height // rows
        for level, (width, blocks) in levels.items():
            picture = Image.new("RGBA", (w * width, h * len(blocks)))
            for i, (c, r) in enumerate(blocks):
                picture.paste(atlas.crop((c * w, r * h, (c + width) * w, (r + 1) * h)), (0, i * h))
            picture.save(out / f"{name}-{level}.webp", quality=92, alpha_quality=100, method=6, exact=False)


def main(src: Path, out: Path) -> None:
    # turn: a row of 8 angles per level, rows 0-7 shading, 8-15 gloss
    split(src, out, "spool-turn", 8, 16, {n: (8, ((0, n), (0, n + 8))) for n in range(8)})
    # face: 16 levels in 8 columns, rows 0-1 shading, 2-3 gloss; reel() never shows level 0
    split(src, out, "spool-face", 8, 4, {n: (1, ((n % 8, n // 8), (n % 8, n // 8 + 2))) for n in range(1, 16)})
    # edge: a column per level, row 0 shading, row 1 gloss
    split(src, out, "spool-edge", 10, 2, {n: (1, ((n, 0), (n, 1))) for n in range(10)})


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(Path(sys.argv[1]), Path(sys.argv[2]))
