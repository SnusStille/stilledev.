#!/usr/bin/env python3
"""Build deterministic Stilledev raster icons and social cards.

Uses only the repository's S path, portrait, NB Architekt fonts and ImageMagick.
Run from the repository root: python3 scripts/build-brand-assets.py
"""
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
META = ROOT / "assets" / "meta"
FONT_LIGHT = ROOT / "assets/fonts/NBArchitektStd-Light-export/NBArchitektStd-Light.otf"
FONT_REGULAR = ROOT / "assets/fonts/NBArchitektStd-Regular-export/NBArchitektStd-Regular.otf"


def run(*args):
    subprocess.run(["convert", *map(str, args)], check=True)


def s_points():
    source = (META / "stilledev.svg").read_text()
    path = re.search(r'<path fill="url\(#silver\)" d="([^"]+)"', source).group(1)
    points = [(float(x), float(y)) for x, y in re.findall(r"[ML]\s*([\d.]+)\s+([\d.]+)", path)]
    if len(points) < 100:
        raise RuntimeError("Unexpected Stilledev S path")
    return points


POINTS = s_points()
MIN_X = min(x for x, _ in POINTS)
MAX_X = max(x for x, _ in POINTS)
MIN_Y = min(y for _, y in POINTS)
MAX_Y = max(y for _, y in POINTS)


def polygon(width, height, supersample=1):
    scale = min(width * 0.66 / (MAX_X - MIN_X), height * 0.70 / (MAX_Y - MIN_Y)) * supersample
    cx = (MIN_X + MAX_X) / 2
    cy = (MIN_Y + MAX_Y) / 2
    return " ".join(
        f"{width * supersample / 2 + (x - cx) * scale:.2f},{height * supersample / 2 + (y - cy) * scale:.2f}"
        for x, y in POINTS
    )


def s_layer(temp, width, height, supersample=4):
    mask = temp / f"s-mask-{width}x{height}.png"
    layer = temp / f"s-layer-{width}x{height}.png"
    hi_w, hi_h = width * supersample, height * supersample
    run("-size", f"{hi_w}x{hi_h}", "xc:black", "-fill", "white", "-stroke", "none",
        "-draw", "polygon " + polygon(width, height, supersample),
        "-resize", f"{width}x{width}", mask)
    run("-size", f"{width}x{height}", "-define", "gradient:angle=135",
        "gradient:#fbffff-#78918c", str(mask), "-alpha", "off",
        "-compose", "CopyOpacity", "-composite", layer)
    return layer


def icon(size, destination, rounded=True):
    with tempfile.TemporaryDirectory() as directory:
        temp = Path(directory)
        alpha = temp / "rounded.png"
        if rounded:
            radius = max(3, round(size * 0.21))
            run("-size", f"{size}x{size}", "xc:none", "-fill", "white",
                "-draw", f"roundrectangle 0,0 {size - 1},{size - 1} {radius},{radius}", alpha)
        run("-size", f"{size}x{size}", "radial-gradient:#17352d-#06100f", *(
            [str(alpha), "-alpha", "off", "-compose", "CopyOpacity", "-composite"] if rounded else []
        ), temp / "background.png")
        run(temp / "background.png", s_layer(temp, size, size), "-compose", "Over", "-composite",
            "-strip", f"PNG32:{destination}")


def annotate(source, destination, commands):
    run(source, "-strip", *commands, "-quality", "90", "-sampling-factor", "4:2:0", destination)


def stilledev_card(temp):
    base = temp / "stilledev-base.png"
    run("-size", "1200x630", "radial-gradient:#15332b-#050c0d", base)
    ring = temp / "ring.png"
    ring_commands = []
    for radius, colour, stroke in [
        (211, "rgba(184,234,214,0.10)", 1),
        (202, "rgba(213,245,232,0.48)", 2),
        (196, "rgba(93,135,122,0.24)", 5),
        (162, "rgba(184,234,214,0.10)", 1),
    ]:
        ring_commands += ["-fill", "none", "-stroke", colour, "-strokewidth", str(stroke),
                          "-draw", f"circle 910,315 {910 + radius},315"]
    run(base, *ring_commands, ring)
    s = s_layer(temp, 360, 360)
    composite = temp / "stilledev-mark.png"
    run(ring, s, "-geometry", "+730+135", "-compose", "Over", "-composite", composite)
    commands = [
        "-font", str(FONT_REGULAR), "-fill", "#b8ead6", "-pointsize", "18",
        "-annotate", "+86+102", "OLIVER STILLE  /  GOTHENBURG, SWEDEN",
        "-font", str(FONT_LIGHT), "-fill", "#f1f8f4", "-pointsize", "94",
        "-annotate", "+82+305", "STILLEDEV.",
        "-font", str(FONT_REGULAR), "-fill", "#b8ead6", "-pointsize", "25",
        "-annotate", "+88+365", "WEBSITES, SOFTWARE & AI.",
        "-stroke", "rgba(184,234,214,0.3)", "-strokewidth", "1", "-draw", "line 88,411 520,411",
        "-stroke", "none", "-font", str(FONT_LIGHT), "-fill", "#b2c2bb", "-pointsize", "23",
        "-annotate", "+88+464", "Custom digital experiences,",
        "-annotate", "+88+499", "designed around your business.",
    ]
    annotate(composite, META / "stilledev-social.jpg", commands)


def budai_card(temp):
    base = temp / "budai-base.png"
    run("-size", "1200x630", "radial-gradient:#142b36-#060d12", base)
    commands = []
    for radius, colour, stroke in [
        (214, "rgba(124,196,213,0.11)", 1),
        (183, "rgba(148,218,224,0.34)", 2),
        (140, "rgba(124,196,213,0.16)", 1),
        (92, "rgba(184,240,228,0.28)", 2),
        (52, "rgba(124,196,213,0.13)", 1),
    ]:
        commands += ["-fill", "none", "-stroke", colour, "-strokewidth", str(stroke),
                     "-draw", f"circle 910,315 {910 + radius},315"]
    commands += [
        "-stroke", "rgba(124,196,213,0.12)", "-strokewidth", "1",
        "-draw", "line 668,315 1152,315", "-draw", "line 910,73 910,557",
        "-stroke", "none", "-fill", "#c8f5e7",
        "-draw", "circle 910,315 928,315",
        "-draw", "circle 1024,202 1029,202",
        "-draw", "circle 781,423 784,423",
    ]
    marked = temp / "budai-orbits.png"
    run(base, *commands, marked)
    text = [
        "-font", str(FONT_REGULAR), "-fill", "#b8ead6", "-pointsize", "18",
        "-annotate", "+86+102", "AI ASSISTANT BY STILLEDEV",
        "-font", str(FONT_LIGHT), "-fill", "#effaf7", "-pointsize", "128",
        "-annotate", "+82+335", "BudAI.",
        "-font", str(FONT_REGULAR), "-fill", "#b8ead6", "-pointsize", "25",
        "-annotate", "+88+397", "AI ASSISTANT & PRODUCT.",
        "-stroke", "rgba(148,218,224,0.28)", "-strokewidth", "1", "-draw", "line 88,443 520,443",
        "-stroke", "none", "-font", str(FONT_LIGHT), "-fill", "#a9c2c5", "-pointsize", "22",
        "-annotate", "+88+499", "GOTHENBURG, SWEDEN",
    ]
    annotate(marked, META / "budai-social.jpg", text)


def about_card(temp):
    portrait = temp / "portrait.jpg"
    # A tighter crop keeps the focus on Oliver rather than the crowd behind him.
    run(META / "oliver-stille.jpg", "-crop", "760x1113+110+20", "+repage",
        "-resize", "430x630!", "-modulate", "92,78,100", portrait)
    base = temp / "about-base.png"
    run("-size", "1200x630", "radial-gradient:#15332b-#050c0d", base)
    composed = temp / "about-composed.png"
    run(base, portrait, "-geometry", "+770+0", "-compose", "Over", "-composite",
        "-fill", "none", "-stroke", "rgba(184,234,214,0.24)", "-strokewidth", "1",
        "-draw", "line 770,45 770,585", composed)
    commands = [
        "-font", str(FONT_REGULAR), "-fill", "#b8ead6", "-pointsize", "18",
        "-annotate", "+76+100", "STILLEDEV  /  FOUNDER & CREATIVE DEVELOPER",
        "-font", str(FONT_LIGHT), "-fill", "#f1f8f4", "-pointsize", "84",
        "-annotate", "+72+280", "OLIVER",
        "-annotate", "+72+368", "STILLE.",
        "-font", str(FONT_REGULAR), "-fill", "#b8ead6", "-pointsize", "23",
        "-annotate", "+78+429", "WEBSITES · SOFTWARE · AI",
        "-stroke", "none", "-font", str(FONT_LIGHT), "-fill", "#b2c2bb", "-pointsize", "21",
        "-annotate", "+78+511", "Gothenburg, Sweden",
    ]
    annotate(composed, META / "oliver-stille-social.jpg", commands)


def main():
    for size, name, rounded in [
        (16, "favicon-16x16.png", True),
        (32, "favicon-32x32.png", True),
        (48, "favicon-48x48.png", True),
        (180, "apple-touch-icon.png", False),
        (192, "stilledev-192.png", True),
        (512, "stilledev-512.png", False),
    ]:
        icon(size, META / name, rounded)
    run(META / "favicon-16x16.png", META / "favicon-32x32.png", META / "favicon-48x48.png", ROOT / "favicon.ico")
    run(META / "oliver-stille.jpg", "-crop", "820x1025+50+20", "+repage",
        "-resize", "640x800", "-modulate", "96,82,100", "-strip", "-quality", "86",
        META / "oliver-stille-portrait.jpg")
    with tempfile.TemporaryDirectory() as directory:
        temp = Path(directory)
        stilledev_card(temp)
        budai_card(temp)
        about_card(temp)
    print("Built 6 PNG icons, favicon.ico, portrait and 3 social cards (1200×630).")


if __name__ == "__main__":
    main()
