"""Pictures of the prints (1.7.0): the model picture ha-bambulab shows while a print runs.

config/bambu_filament_organiser/pictures/<entry_id>/<print_id>.webp, plus job.webp for the running print.
Everything here reads or writes files or decodes images: call it in the executor (the path helpers excepted).
"""

from __future__ import annotations

import io
import logging
import os
import re
import shutil
import uuid

from homeassistant.core import HomeAssistant

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

JOB = "job"  # file name (without .webp) of the picture of the running print
MAX_INPUT = 10 * 1024 * 1024
MAX_PIXELS = 16_000_000
MAX_SIDE = 480
BACKGROUND = (205, 209, 214)  # of the JPEG: white and black models both show on it
MARGIN = 0.06
_ID = re.compile(r"[A-Za-z0-9_-]{1,64}")


def valid_id(value: object) -> bool:
    """Entry ids and print ids go into paths and URLs: only plain id characters."""
    return isinstance(value, str) and _ID.fullmatch(value) is not None


def folder(hass: HomeAssistant, entry_id: str) -> str | None:
    return hass.config.path(DOMAIN, "pictures", entry_id) if valid_id(entry_id) else None


def path(hass: HomeAssistant, entry_id: str, name: str) -> str | None:
    base = folder(hass, entry_id)
    return os.path.join(base, f"{name}.webp") if base and valid_id(name) else None


def shrink(data: bytes) -> bytes | None:
    """A small WebP of the picture, transparency kept and empty margins cut off; None when that cannot be done."""
    if not data or len(data) > MAX_INPUT:
        return None
    try:
        from PIL import Image  # part of Home Assistant, but a picture is never worth an error

        with Image.open(io.BytesIO(data)) as src:
            if src.width * src.height > MAX_PIXELS:
                return None
            alpha = src.mode in ("RGBA", "LA", "PA") or "transparency" in src.info
            img = src.convert("RGBA" if alpha else "RGB")
        if alpha:
            box = img.getchannel("A").point(lambda a: 255 if a > 16 else 0).getbbox()
            if box is None:
                return None  # nothing but transparency
            img = img.crop(box)
        img.thumbnail((MAX_SIDE, MAX_SIDE))
        out = io.BytesIO()
        img.save(out, "WEBP", quality=85)
        return out.getvalue()
    except Exception as err:  # noqa: BLE001
        _LOGGER.debug("Could not shrink the print picture: %s", err)
        return None


def jpeg(data: bytes) -> bytes | None:
    """The stored picture as a JPEG for notifications (phones and Telegram do not reliably take WebP): 2:1, as Android
    crops notification pictures to that, the model in the middle of a light grey; None when that cannot be done."""
    if not data or len(data) > MAX_INPUT:
        return None
    try:
        from PIL import Image

        with Image.open(io.BytesIO(data)) as src:
            if src.width * src.height > MAX_PIXELS:
                return None
            img = src.convert("RGBA")
        # the canvas is made around the model, so the model is never scaled
        height = round(max(img.height, img.width / 2) / (1 - 2 * MARGIN))
        canvas = Image.new("RGB", (2 * height, height), BACKGROUND)
        canvas.paste(img, ((canvas.width - img.width) // 2, (canvas.height - img.height) // 2), img)
        out = io.BytesIO()
        canvas.save(out, "JPEG", quality=88)
        return out.getvalue()
    except Exception as err:  # noqa: BLE001
        _LOGGER.debug("Could not convert the print picture: %s", err)
        return None


def share(folders: list[str], source: str) -> str | None:
    """A temporary JPEG copy of the stored picture `source` in the first folder that takes it; its path, else None."""
    data = jpeg(read(source) or b"")
    if data is None:
        return None
    name = f"{DOMAIN}_{uuid.uuid4().hex}.jpg"
    for base in folders:
        target = os.path.join(base, name)
        try:
            write(target, data)
        except OSError as err:
            _LOGGER.debug("Could not write %s: %s", target, err)
            remove(target + ".tmp", target)
            continue
        return target
    return None


def write(target: str, data: bytes) -> None:
    os.makedirs(os.path.dirname(target), exist_ok=True)
    tmp = target + ".tmp"
    with open(tmp, "wb") as fh:
        fh.write(data)
    os.replace(tmp, target)


def read(target: str) -> bytes | None:
    try:
        with open(target, "rb") as fh:
            return fh.read()
    except OSError:
        return None


def rename(source: str, target: str) -> bool:
    try:
        os.replace(source, target)
    except OSError:
        return False
    return True


def remove(*targets: str | None) -> None:
    for target in targets:
        if target:
            try:
                os.remove(target)
            except OSError:
                pass


def cleanup(base: str, keep: set[str]) -> set[str]:
    """Delete every file in the printer's folder whose name is not in `keep`; returns the kept names that exist."""
    found: set[str] = set()
    try:
        files = os.listdir(base)
    except OSError:
        return found
    for file in files:
        name, ext = os.path.splitext(file)
        if ext == ".webp" and name in keep:
            found.add(name)
        else:
            remove(os.path.join(base, file))
    return found


def remove_folder(base: str) -> None:
    shutil.rmtree(base, ignore_errors=True)
