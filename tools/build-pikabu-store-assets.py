import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps

UPLOADS = r"C:\Users\kvazirog\.gemini\antigravity\brain\fc58b7ff-d1b1-448a-a359-522d6b7ae6db\browser_sandbox\uploads"
SHOTS_SRC = r"C:\Users\kvazirog\.gemini\antigravity\brain\fc58b7ff-d1b1-448a-a359-522d6b7ae6db\scratch\mobile-shots"
os.makedirs(UPLOADS, exist_ok=True)


def load_font(size):
    for path in (
        r"C:\Windows\Fonts\georgiab.ttf",
        r"C:\Windows\Fonts\timesbd.ttf",
        r"C:\Windows\Fonts\segoeuib.ttf",
    ):
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_title(im, text, y_center, font_size, sub_text=None):
    draw = ImageDraw.Draw(im)
    w, h = im.size
    font = load_font(font_size)
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (w - tw) // 2 - bbox[0]
    ty = y_center - th // 2 - bbox[1]

    # Warm glow behind title
    glow = Image.new("RGBA", im.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((tx + bbox[0] - 80, ty + bbox[1] - 40, tx + bbox[2] + 80, ty + bbox[3] + 50), fill=(242, 185, 72, 95))
    glow = glow.filter(ImageFilter.GaussianBlur(36))
    im.alpha_composite(glow)

    draw = ImageDraw.Draw(im)
    # Thick cartoon outline + drop shadow
    for ox in range(-6, 7, 2):
        for oy in range(-6, 7, 2):
            if ox * ox + oy * oy <= 42:
                draw.text((tx + ox, ty + oy + 4), text, font=font, fill=(18, 11, 8, 255))
    draw.text((tx, ty), text, font=font, fill=(255, 244, 214, 255))

    # Golden rule cleanly below baseline
    rule_w = int(tw * 0.68)
    rx0 = (w - rule_w) // 2
    ry = ty + bbox[3] + 24
    draw.rounded_rectangle((rx0, ry, rx0 + rule_w, ry + 7), radius=4, fill=(242, 195, 92, 240), outline=(20, 13, 9, 255), width=2)

    if sub_text:
        sfont = load_font(max(24, font_size // 4))
        sb = draw.textbbox((0, 0), sub_text, font=sfont)
        sw = sb[2] - sb[0]
        sx = (w - sw) // 2 - sb[0]
        sy = ry + 20 - sb[1]
        for ox, oy in ((-2, 2), (2, 2), (0, 3), (-2, -1), (2, -1)):
            draw.text((sx + ox, sy + oy), sub_text, font=sfont, fill=(18, 11, 8, 240))
        draw.text((sx, sy), sub_text, font=sfont, fill=(246, 214, 146, 255))


def build_square_icon():
    bg = Image.open("public/assets/ui/ui_menu_bg_artifact.webp").convert("RGBA")
    im = ImageOps.fit(bg, (1024, 1024), method=Image.Resampling.LANCZOS, centering=(0.5, 0.45))

    # Subtle bottom dark gradient for readability
    grad = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for y in range(600, 1024):
        a = int(190 * ((y - 600) / 424) ** 1.3)
        gd.line([(0, y), (1024, y)], fill=(12, 9, 14, a))
    im.alpha_composite(grad)

    # Center Knight portrait badge from portraits sheet (top-left portrait cell)
    portraits = Image.open("public/assets/portraits/ui_hero_portraits_v01.webp").convert("RGBA")
    pw, ph = portraits.size
    # Sheet is 4x1 strip of 4 heroes (knight = first cell)
    cw = pw // 4
    knight = portraits.crop((0, 0, cw, ph)).resize((460, 460), Image.Resampling.LANCZOS)
    # Rounded frame
    mask = Image.new("L", (460, 460), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 459, 459), radius=56, fill=255)
    frame = Image.new("RGBA", (500, 500), (0, 0, 0, 0))
    fd = ImageDraw.Draw(frame)
    fd.rounded_rectangle((6, 12, 494, 498), radius=66, fill=(14, 9, 8, 220))
    fd.rounded_rectangle((6, 6, 494, 492), radius=66, fill=(242, 195, 92, 255), outline=(20, 13, 9, 255), width=10)
    frame.paste(knight, (20, 20), mask)
    im.alpha_composite(frame, ((1024 - 500) // 2, 150))

    draw_title(im, "MYTHFALL", 795, 132, "РОГАЛИК · ПАНТЕОН")
    out = os.path.join(UPLOADS, "mythfall_icon_1024.png")
    im.convert("RGB").save(out, "PNG", optimize=True)
    print("Saved", out, im.size)


def build_horizontal_cover():
    bg = Image.open("public/assets/ui/ui_menu_bg_artifact.webp").convert("RGBA")
    im = ImageOps.fit(bg, (1920, 1080), method=Image.Resampling.LANCZOS, centering=(0.5, 0.42))

    # Vignette for rich contrast
    vig = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vig)
    vd.rectangle((0, 0, 1920, 1080), fill=(10, 8, 16, 72))
    im.alpha_composite(vig)

    # Place 4 hero portraits subtly flanking bottom
    portraits = Image.open("public/assets/portraits/ui_hero_portraits_v01.webp").convert("RGBA")
    pw, ph = portraits.size
    cw = pw // 4
    cells = [portraits.crop((i * cw, 0, (i + 1) * cw, ph)) for i in range(4)]
    positions = [405, 675, 1015, 1285]
    for cell, x in zip(cells, positions):
        card = cell.resize((210, 210), Image.Resampling.LANCZOS)
        mask = Image.new("L", (210, 210), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, 209, 209), radius=28, fill=255)
        box = Image.new("RGBA", (230, 230), (0, 0, 0, 0))
        bd = ImageDraw.Draw(box)
        bd.rounded_rectangle((4, 8, 226, 228), radius=34, fill=(14, 9, 8, 220))
        bd.rounded_rectangle((4, 4, 226, 224), radius=34, fill=(242, 195, 92, 255), outline=(20, 13, 9, 255), width=6)
        box.paste(card, (10, 10), mask)
        im.alpha_composite(box, (x, 760))

    draw_title(im, "MYTHFALL", 440, 210, "ЭКШЕН-РОГАЛИК В МИРЕ МИФОВ")
    out = os.path.join(UPLOADS, "mythfall_cover_1920x1080.png")
    im.convert("RGB").save(out, "PNG", optimize=True)
    print("Saved", out, im.size)


def build_screenshots():
    mapping = [
        ("mob_06_playing.png", "shot_1_battle.png"),
        ("mob_01_menu.png", "shot_2_menu.png"),
        ("mob_04_hero.png", "shot_3_hero.png"),
        ("mob_07_pause.png", "shot_4_pause.png"),
    ]
    for src_name, dst_name in mapping:
        src = os.path.join(SHOTS_SRC, src_name)
        if not os.path.exists(src):
            print("Missing screenshot:", src)
            continue
        im = Image.open(src).convert("RGB")
        # Exact 9:16 vertical screenshot (720x1280) required by Pikabu Studio
        fitted = ImageOps.fit(im, (720, 1280), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
        out = os.path.join(UPLOADS, dst_name)
        fitted.save(out, "PNG", optimize=True)
        print("Saved", out, fitted.size)


def build_csv():
    rows = [
        "id;name;type;description;price",
        "hero_berserker;Берсерк;non_consumable;Премиум-герой: два топора и активка Ярость (x2 скорость атаки на 6 с);99.00",
        "hero_assassin;Ассасин;non_consumable;Премиум-герой: кинжалы и Теневой рывок с критическим уроном;99.00",
        "hero_necromancer;Некромант;non_consumable;Премиум-герой: гримуар и призыв 15 скелетов в бою;99.00",
        "god_frost;Пантеон Фрост;non_consumable;Божество льда: 8 автоатак с замедлением и заморозкой;69.00",
        "god_volt;Пантеон Вольт;non_consumable;Божество молнии: 8 автоатак с цепными разрядами и критами;69.00",
        "vip_noads;Отключить рекламу (VIP);non_consumable;Мгновенные бонусы без просмотра рекламы: удвоение золота, доп. рероллы и воскрешение;89.00",
    ]
    content = "\ufeff" + "\r\n".join(rows) + "\r\n"
    for path in ("docs/pikabu_products.csv", os.path.join(UPLOADS, "pikabu_products.csv")):
        with open(path, "w", encoding="utf-8", newline="") as f:
            f.write(content)
        print("Saved", path)


if __name__ == "__main__":
    build_square_icon()
    build_horizontal_cover()
    build_screenshots()
    build_csv()
