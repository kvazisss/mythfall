from PIL import Image, ImageDraw

SRC = "public/assets/icons/ui_menu_32bit_v01.webp"
OUT = "public/assets/icons/ui_menu_32bit_v01.webp"

INK = (13, 10, 12, 255)
GOLD_HI = (255, 246, 184, 255)
GOLD_1 = (255, 212, 82, 255)
GOLD_2 = (224, 152, 40, 255)
GOLD_3 = (158, 92, 22, 255)
WOOD_1 = (136, 84, 46, 255)
WOOD_2 = (92, 52, 28, 255)
RUBY_HI = (255, 198, 214, 255)
RUBY_1 = (242, 68, 104, 255)
RUBY_2 = (188, 28, 62, 255)
RUBY_3 = (118, 16, 40, 255)
EMER_HI = (196, 255, 210, 255)
EMER_1 = (78, 224, 118, 255)
EMER_2 = (34, 156, 76, 255)
SLATE_HI = (210, 222, 238, 255)
SLATE_1 = (140, 156, 178, 255)
SLATE_2 = (82, 94, 114, 255)


def add_outline(im):
    w, h = im.size
    src = im.load()
    out = im.copy()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] > 0:
                continue
            hit = False
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] > 0:
                    hit = True
                    break
            if hit:
                dst[x, y] = INK
    return out


def draw_trophy():
    im = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    p = im.load()

    def rect(x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                p[x, y] = c

    # Handles (left & right)
    for y in range(7, 15):
        p[5, y] = GOLD_2 if y > 9 else GOLD_1
        p[6, y] = GOLD_1 if y < 12 else GOLD_3
        p[25, y] = GOLD_2 if y < 12 else GOLD_3
        p[26, y] = GOLD_3
    rect(6, 6, 8, 7, GOLD_1)
    rect(23, 6, 25, 7, GOLD_2)
    rect(6, 14, 9, 15, GOLD_3)
    rect(22, 14, 25, 15, GOLD_3)

    # Cup rim
    rect(8, 4, 23, 5, GOLD_HI)
    rect(8, 6, 23, 6, GOLD_1)

    # Cup body (tapers smoothly)
    for y in range(7, 19):
        shrink = max(0, (y - 11) // 2)
        x0 = 9 + shrink
        x1 = 22 - shrink
        for x in range(x0, x1 + 1):
            if x <= x0 + 1:
                p[x, y] = GOLD_HI if y < 14 else GOLD_1
            elif x <= x0 + 5:
                p[x, y] = GOLD_1
            elif x >= x1 - 2:
                p[x, y] = GOLD_3
            else:
                p[x, y] = GOLD_2

    # Sparkle / star on cup
    p[15, 9] = GOLD_HI
    p[16, 9] = GOLD_HI
    rect(14, 10, 17, 11, GOLD_HI)
    p[15, 12] = GOLD_HI
    p[16, 12] = GOLD_HI

    # Stem
    rect(14, 19, 17, 22, GOLD_2)
    rect(14, 19, 15, 22, GOLD_1)
    rect(12, 22, 19, 23, GOLD_1)
    rect(17, 22, 19, 23, GOLD_3)

    # Pedestal base
    rect(9, 24, 22, 27, WOOD_1)
    rect(17, 24, 22, 27, WOOD_2)
    rect(11, 25, 20, 25, GOLD_2)
    rect(8, 28, 23, 28, WOOD_2)

    # Little top sparkle
    p[26, 3] = GOLD_HI
    p[25, 4] = GOLD_1
    p[27, 4] = GOLD_1
    p[26, 5] = GOLD_HI

    return add_outline(im).resize((64, 64), Image.NEAREST)


def draw_shop_gem():
    im = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    p = im.load()

    # Royal faceted ruby gem in golden crown-like bezel
    # Top crown prongs
    for x in (9, 10, 15, 16, 21, 22):
        p[x, 5] = GOLD_HI
        p[x, 6] = GOLD_1
    for x in range(8, 24):
        p[x, 7] = GOLD_1 if x < 16 else GOLD_2
        p[x, 8] = GOLD_2 if x < 18 else GOLD_3

    # Ruby upper bevel (y = 9..13)
    for y in range(9, 14):
        grow = y - 9
        x0 = max(5, 9 - grow)
        x1 = min(26, 22 + grow)
        for x in range(x0, x1 + 1):
            if x <= x0 + 3:
                p[x, y] = RUBY_HI if y <= 11 else RUBY_1
            elif x <= 18:
                p[x, y] = RUBY_1
            elif x >= x1 - 3:
                p[x, y] = RUBY_3
            else:
                p[x, y] = RUBY_2

    # Inner diamond highlight
    for y in range(10, 14):
        for x in range(12, 18):
            if (x + y) % 3 != 0:
                p[x, y] = RUBY_HI if x < 15 and y < 12 else RUBY_1

    # Ruby lower pyramid (y = 14..26)
    for y in range(14, 27):
        shrink = y - 14
        x0 = 5 + shrink
        x1 = 26 - shrink
        if x0 > x1:
            break
        for x in range(x0, x1 + 1):
            if x <= x0 + 2:
                p[x, y] = RUBY_1
            elif x >= x1 - 2:
                p[x, y] = RUBY_3
            else:
                p[x, y] = RUBY_2 if x > 15 else RUBY_1

    # Golden side clasps
    for y in range(12, 16):
        p[5, y] = GOLD_HI if y < 14 else GOLD_1
        p[6, y] = GOLD_2
        p[25, y] = GOLD_2
        p[26, y] = GOLD_3

    # Sparkles
    p[4, 6] = GOLD_HI
    p[3, 7] = GOLD_1
    p[5, 7] = GOLD_1
    p[4, 8] = GOLD_HI
    p[27, 21] = GOLD_HI
    p[26, 22] = GOLD_1
    p[28, 22] = GOLD_1
    p[27, 23] = GOLD_HI

    return add_outline(im).resize((64, 64), Image.NEAREST)


def draw_noads():
    im = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    p = im.load()

    # Golden VIP shield with emerald core & red slash
    for y in range(4, 28):
        if y < 7:
            x0, x1 = 7, 24
        elif y < 18:
            x0, x1 = 6, 25
        else:
            shrink = y - 17
            x0 = 6 + shrink
            x1 = 25 - shrink
        if x0 > x1:
            break
        for x in range(x0, x1 + 1):
            is_border = x <= x0 + 1 or x >= x1 - 1 or y <= 5 or y >= 26
            if is_border:
                p[x, y] = GOLD_HI if x < 14 and y < 14 else (GOLD_1 if x < 18 else GOLD_3)
            else:
                p[x, y] = EMER_HI if (x < 13 and y < 13) else (EMER_1 if x < 18 else EMER_2)

    # Diagonal prohibition slash across shield (clear "No Ads" icon)
    for i in range(0, 16):
        x = 8 + i
        y = 22 - i
        for dx, dy in ((0, 0), (1, 0), (0, 1)):
            if 6 <= x + dx <= 25 and 6 <= y + dy <= 24:
                p[x + dx, y + dy] = RUBY_HI if (dx == 0 and dy == 0 and i < 6) else RUBY_1

    return add_outline(im).resize((64, 64), Image.NEAREST)


def main():
    base = Image.open(SRC).convert("RGBA")
    # Preserve top 256x256 intact (idempotent if re-run)
    top = base.crop((0, 0, 256, 256))
    sheet = Image.new("RGBA", (256, 320), (0, 0, 0, 0))
    sheet.paste(top, (0, 0))
    sheet.paste(draw_trophy(), (0, 256))
    sheet.paste(draw_shop_gem(), (64, 256))
    sheet.paste(draw_noads(), (128, 256))
    sheet.save(OUT, "WEBP", lossless=True)
    print(f"Updated {OUT}: {sheet.size}")


if __name__ == "__main__":
    main()
