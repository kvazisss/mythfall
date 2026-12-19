import math
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_WEBP = ROOT / "public" / "assets" / "icons" / "ui_achievements_32bit_v01.webp"
PREV_PNG = Path(r"C:\Users\kvazirog\.gemini\antigravity\brain\fc58b7ff-d1b1-448a-a359-522d6b7ae6db\scratch\ui_achievements_32bit_preview.png")

# Unified 32-bit MYTHFALL RPG palette
T = (0, 0, 0, 0)
INK  = (22, 14, 20, 255)
INK2 = (44, 30, 38, 255)

G0, G1, G2, G3, G4, G5 = (118,66,14,255), (168,102,22,255), (224,158,36,255), (252,206,62,255), (255,240,148,255), (255,252,224,255)
W0, W1, W2, W3, W4     = (64,34,18,255), (104,58,28,255), (148,88,44,255), (192,126,68,255), (226,168,108,255)
B0, B1, B2, B3, B4     = (116,104,98,255), (164,152,142,255), (216,206,194,255), (242,236,224,255), (255,252,246,255)
S0, S1, S2, S3, S4     = (54,62,82,255), (88,100,124,255), (134,150,178,255), (186,204,228,255), (232,244,255,255)
C0, C1, C2, C3, C4     = (24,96,122,255), (40,150,176,255), (78,206,222,255), (152,240,248,255), (226,252,255,255)
P0, P1, P2, P3, P4     = (64,28,118,255), (108,48,178,255), (162,88,234,255), (214,156,255,255), (246,226,255,255)
U0, U1, U2, U3, U4     = (26,62,128,255), (44,102,188,255), (76,150,234,255), (136,202,255,255), (214,240,255,255)
R0, R1, R2, R3, R4     = (110,18,28,255), (168,32,40,255), (224,58,60,255), (252,118,104,255), (255,198,182,255)
E0, E1, E2, E3, E4     = (22,88,36,255), (42,140,52,255), (82,196,78,255), (152,238,118,255), (222,255,196,255)
F0, F1, F2, F3, F4     = (146,32,12,255), (212,72,18,255), (248,136,28,255), (255,204,58,255), (255,248,184,255)


class Cv:
    def __init__(self):
        self.S = 2  # Native 64x64 logical resolution (all 0..32 coords scaled x2 smoothly)
        self.N = 64
        self.g = [[T] * self.N for _ in range(self.N)]

    def put_raw(self, x, y, c):
        if 2 <= x <= self.N - 3 and 2 <= y <= self.N - 3:
            self.g[y][x] = c

    def put(self, x, y, c):
        xi, yi = int(round(x * self.S)), int(round(y * self.S))
        for dy in range(self.S):
            for dx in range(self.S):
                self.put_raw(xi + dx, yi + dy, c)

    def rect(self, x0, y0, w, h, c):
        for y in range(int(round(y0 * self.S)), int(round((y0 + h) * self.S))):
            for x in range(int(round(x0 * self.S)), int(round((x0 + w) * self.S))):
                self.put_raw(x, y, c)

    def rrect(self, x0, y0, w, h, rad, fn):
        sx0, sy0, sw, sh, srad = x0 * self.S, y0 * self.S, w * self.S, h * self.S, rad * self.S
        for y in range(int(sy0), int(sy0 + sh)):
            for x in range(int(sx0), int(sx0 + sw)):
                rx = max(0.0, max(sx0 + srad - x, x - (sx0 + sw - 1 - srad)))
                ry = max(0.0, max(sy0 + srad - y, y - (sy0 + sh - 1 - srad)))
                if rx * rx + ry * ry <= srad * srad + 0.8:
                    self.put_raw(x, y, fn(x / self.S, y / self.S) if callable(fn) else fn)

    def disk(self, cx, cy, rx, ry, fn):
        scx, scy, srx, sry = cx * self.S, cy * self.S, max(0.2, rx * self.S), max(0.2, ry * self.S)
        for y in range(2, self.N - 2):
            for x in range(2, self.N - 2):
                dx = (x - scx) / srx
                dy = (y - scy) / sry
                d = dx * dx + dy * dy
                if d <= 1.0:
                    self.put_raw(x, y, fn(x / self.S, y / self.S, d) if callable(fn) else fn)

    def line(self, x0, y0, x1, y1, rad, fn):
        sx0, sy0, sx1, sy1, srad = x0 * self.S, y0 * self.S, x1 * self.S, y1 * self.S, rad * self.S
        vx, vy = sx1 - sx0, sy1 - sy0
        l2 = max(1e-6, vx * vx + vy * vy)
        for y in range(2, self.N - 2):
            for x in range(2, self.N - 2):
                t = max(0.0, min(1.0, ((x - sx0) * vx + (y - sy0) * vy) / l2))
                px, py = sx0 + t * vx, sy0 + t * vy
                d = math.hypot(x - px, y - py)
                if d <= srad:
                    self.put_raw(x, y, fn(x / self.S, y / self.S, t, d / self.S) if callable(fn) else fn)

    def poly(self, pts, fn):
        spts = [(px * self.S, py * self.S) for px, py in pts]
        n = len(spts)
        for y in range(2, self.N - 2):
            for x in range(2, self.N - 2):
                inside = False
                j = n - 1
                for i in range(n):
                    xi, yi = spts[i]
                    xj, yj = spts[j]
                    if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi):
                        inside = not inside
                    j = i
                if inside:
                    self.put_raw(x, y, fn(x / self.S, y / self.S) if callable(fn) else fn)

    def spark(self, cx, cy, r=2, c1=G5, c2=G3):
        scx, scy, sr = int(round(cx * self.S)), int(round(cy * self.S)), int(round(r * self.S))
        self.put_raw(scx, scy, c1)
        for d in range(1, sr + 1):
            col = c2 if d >= sr - 1 else c1
            self.put_raw(scx - d, scy, col); self.put_raw(scx + d, scy, col)
            self.put_raw(scx, scy - d, col); self.put_raw(scx, scy + d, col)
            if d <= max(1, sr // 3):
                self.put_raw(scx - d, scy - d, c2); self.put_raw(scx + d, scy - d, c2)
                self.put_raw(scx - d, scy + d, c2); self.put_raw(scx + d, scy + d, c2)

    def roman(self, text, cx, cy, col=G5, shad=G0):
        glyphs = {
            "I": ["111", "010", "010", "010", "111"],
            "V": ["101", "101", "101", "101", "010"],
        }
        total_w = sum(len(glyphs[ch][0]) for ch in text) + (len(text) - 1)
        ox = int(round((cx - total_w / 2.0) * self.S))
        oy = int(round((cy - 2.5) * self.S))
        for ch in text:
            rows = glyphs[ch]
            for ry, r in enumerate(rows):
                for rx, bit in enumerate(r):
                    if bit == "1":
                        for dy in range(self.S):
                            for dx in range(self.S):
                                self.put_raw(ox + rx * self.S + dx, oy + ry * self.S + dy + 1, shad)
                                self.put_raw(ox + rx * self.S + dx, oy + ry * self.S + dy, col)
            ox += (len(rows[0]) + 1) * self.S

    def outline(self):
        # 2px crisp dark cartoon ink outline at 64x64 + subtle top-left bevel highlight
        snap = [row[:] for row in self.g]
        for y in range(self.N):
            for x in range(self.N):
                if snap[y][x][3] > 0:
                    continue
                near = False
                for dy in (-2, -1, 0, 1, 2):
                    for dx in (-2, -1, 0, 1, 2):
                        if dx * dx + dy * dy > 4:
                            continue
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < self.N and 0 <= ny < self.N and snap[ny][nx][3] > 0:
                            near = True
                            break
                    if near:
                        break
                if near:
                    self.g[y][x] = INK


# Reusable pixel-art motifs
def draw_skull(c, cx=15.5, cy=13.5, scale=1.0, pal=(B0,B1,B2,B3,B4)):
    p0, p1, p2, p3, p4 = pal
    c.disk(cx, cy, 8.5*scale, 7.6*scale, lambda x,y,d: p0 if d>0.78 and x>cx else (p1 if d>0.62 and (x>cx or y>cy+2) else (p4 if (cx-x)*0.05+(cy-y)*0.06>0.3 else (p3 if x<cx else p2))))
    w = int(round(11*scale)); h = int(round(5*scale))
    c.rrect(int(cx-w/2), int(cy+4*scale), w, h, 1, lambda x,y: p3 if x<cx else p2)
    for x in range(int(cx-w/2+1), int(cx+w/2)):
        for y in range(int(cy+8*scale), int(cy+11*scale)):
            c.put(x, y, INK if (x - int(cx)) % 3 == 0 else p2)
    c.disk(cx-3.2*scale, cy+1.0*scale, 2.1*scale, 2.2*scale, INK)
    c.disk(cx+3.2*scale, cy+1.0*scale, 2.1*scale, 2.2*scale, INK)
    c.put(cx, cy+4.5*scale, INK); c.put(cx-0.5, cy+5*scale, INK); c.put(cx+0.5, cy+5*scale, INK)

def draw_sword(c, x0, y0, x1, y1, blade=(S1,S2,S3,S4), hilt=(G1,G2,G3)):
    c.line(x0, y0, x1, y1, 1.8, lambda x,y,t,d: blade[3] if d<0.7 else (blade[2] if x<16 else blade[0]))
    # crossguard near x0,y0
    ang = math.atan2(y1-y0, x1-x0)
    gx, gy = x0 + math.cos(ang)*5.5, y0 + math.sin(ang)*5.5
    px, py = -math.sin(ang)*4.2, math.cos(ang)*4.2
    c.line(gx-px, gy-py, gx+px, gy+py, 1.3, hilt[2])
    c.line(x0, y0, gx, gy, 1.3, W2)
    c.disk(x0, y0, 1.6, 1.6, hilt[2])

def draw_shield(c, cx=15.5, cy=15.5, rx=9.5, ry=10.5, fill=(U1,U2,U3), rim=(G1,G2,G3,G4)):
    for y in range(int(cy-ry), int(cy+ry+1)):
        t = (y - (cy-ry)) / max(1, 2*ry)
        hw = rx * (1.0 if t < 0.45 else max(0.0, 1.0 - ((t - 0.45) / 0.55) ** 1.35))
        for x in range(int(cx-hw), int(cx+hw+1)):
            edge = (abs(x - cx) >= hw - 1.6) or (y <= cy - ry + 2)
            if edge:
                c.put(x, y, rim[3] if y < cy - 3 else (rim[2] if x < cx else rim[0]))
            else:
                c.put(x, y, fill[2] if x < cx - 1 and y < cy else (fill[1] if x < cx + 2 else fill[0]))

def draw_heart(c, cx=15.5, cy=16.0, sx=7.2, sy=7.0, pal=(R0,R1,R2,R3,R4)):
    for y in range(2, 30):
        for x in range(2, 30):
            nx = (x - cx) / sx
            ny = -(y - cy) / sy
            if (nx*nx + ny*ny - 1)**3 - nx*nx*(ny**3) <= 0:
                if x < cx - 1 and y < cy - 1: c.put(x, y, pal[4])
                elif x < cx and y < cy + 2: c.put(x, y, pal[3])
                elif x > cx + 3 or y > cy + 4: c.put(x, y, pal[1])
                else: c.put(x, y, pal[2])

def draw_flame(c, cx=15.5, cy=18.0, rx=7.5, ry=10.5, pal=(F0,F1,F2,F3,F4)):
    for y in range(3, 29):
        t = (y - (cy - ry)) / max(1, 2*ry)
        if t < 0 or t > 1: continue
        w = rx * math.sin(t * math.pi) ** 0.72 * (1.0 + 0.22 * math.sin(t * 9))
        sway = math.sin(t * 5.0) * 1.4 * (1 - t)
        for x in range(int(cx + sway - w), int(cx + sway + w + 1)):
            dist = abs(x - (cx + sway)) / max(0.5, w)
            if dist < 0.35 and t > 0.42: c.put(x, y, pal[4])
            elif dist < 0.62 and t > 0.25: c.put(x, y, pal[3])
            elif dist < 0.85: c.put(x, y, pal[2])
            else: c.put(x, y, pal[1] if t < 0.8 else pal[0])

def draw_crystal(c, cx=15.5, cy=15.5, rx=8.0, ry=11.5, pal=(P0,P1,P2,P3,P4)):
    for y in range(int(cy-ry), int(cy+ry+1)):
        t = 1.0 - abs(y - cy) / max(1, ry)
        hw = max(0, int(round(rx * t)))
        for x in range(int(cx - hw), int(cx + hw + 1)):
            left, up = x < cx, y < cy
            inner = abs(x - cx) < hw * 0.45 and abs(y - cy) < ry * 0.55
            if inner: c.put(x, y, pal[4] if up else pal[3])
            elif up and left: c.put(x, y, pal[3])
            elif up: c.put(x, y, pal[2])
            elif left: c.put(x, y, pal[1])
            else: c.put(x, y, pal[0])

def draw_crown(c, ybase=22, h=13, pal=(G0,G1,G2,G3,G4,G5)):
    pts = [(5, ybase), (4, ybase-h), (10, ybase-h+6), (15.5, ybase-h-2), (21, ybase-h+6), (27, ybase-h), (26, ybase)]
    c.poly(pts, lambda x,y: pal[4] if y < ybase-h+5 else (pal[3] if x < 16 else pal[2]))
    c.rrect(5, ybase-3, 22, 4, 1, lambda x,y: pal[4] if y == ybase-3 else (pal[2] if x < 18 else pal[0]))
    c.disk(15.5, ybase-2, 2.0, 1.8, R2); c.put(15, ybase-2, R4)
    c.disk(9.5, ybase-2, 1.4, 1.3, U2); c.disk(21.5, ybase-2, 1.4, 1.3, E2)

def draw_laurel(c, col1=E2, col2=E3, col0=E0):
    for side in (-1, 1):
        for i in range(6):
            ang = 0.65 + i * 0.34
            lx = 15.5 + side * math.sin(ang) * 11.2
            ly = 16.5 + math.cos(ang) * 9.8
            c.disk(lx, ly, 2.1, 1.5, col2 if i % 2 == 0 else col1)
            c.put(lx - side * 0.8, ly + 0.8, col0)

def draw_chest(c, open_lid=False, royal=False):
    trim = (G0,G1,G2,G3,G4)
    wood = (P0,P1,P2,P3) if royal else (W0,W1,W2,W3)
    if open_lid:
        c.rrect(5, 5, 22, 7, 2, lambda x,y: trim[3] if (x<=7 or x>=24) else wood[2])
        c.disk(12, 13, 3.2, 2.5, G3); c.disk(19, 13, 3.2, 2.5, G3); c.disk(15.5, 11.5, 3.8, 2.8, G4)
    else:
        c.rrect(5, 7, 22, 8, 3, lambda x,y: trim[3] if (x<=7 or x>=24 or x in (11,20)) else (wood[3] if y<10 else wood[2]))
    c.rrect(5, 15, 22, 11, 2, lambda x,y: trim[2] if (x<=7 or x>=24 or y==15 or y==25) else (wood[1] if y>21 else wood[2]))
    c.rect(13, 13, 6, 6, G3); c.rect(15, 15, 2, 2, INK)


# ==================== 60 UNIQUE ICON BUILDERS (6 ROWS x 10 COLS) ====================
def build_icons():
    out = []

    # ---------- ROW 1: COMBAT (10) ----------
    # 0: combat_50 — Первая кровь (dagger + blood drop)
    c = Cv(); draw_sword(c, 8, 24, 24, 7)
    c.disk(23.5, 18.5, 3.4, 4.2, lambda x,y,d: R4 if x<23 and y<18 else (R2 if d<0.7 else R0))
    c.poly([(23.5,11),(20.5,17),(26.5,17)], R2); out.append(c)

    # 1: combat_250 — Опытный боец (crossed swords)
    c = Cv(); draw_sword(c, 6, 25, 25, 6); draw_sword(c, 25, 25, 6, 6); out.append(c)

    # 2: combat_500 — Косарь чащи (scythe + leaf)
    c = Cv()
    c.line(8, 27, 22, 6, 1.6, lambda x,y,t,d: W3 if d<0.7 else W1)
    c.poly([(22,5),(10,7),(6,13),(12,11),(20,10)], lambda x,y: S4 if y<9 else S2)
    c.disk(12, 18, 4.0, 2.4, lambda x,y,d: E3 if y<18 else E1); out.append(c)

    # 3: horde — Гроза орды (skull + laurel + blades + rare spark)
    c = Cv(); draw_sword(c, 5, 25, 26, 5); draw_sword(c, 26, 25, 5, 5)
    draw_laurel(c, G2, G3, G0); draw_skull(c, 15.5, 14.5, 0.78); c.spark(26, 6, 2); out.append(c)

    # 4: combat_2500 — Неостановимый вал (flame wave + 3 skulls)
    c = Cv(); draw_flame(c, 15.5, 16, 11.5, 12)
    draw_skull(c, 10, 18, 0.52); draw_skull(c, 21, 18, 0.52); draw_skull(c, 15.5, 15, 0.65)
    c.spark(26, 6, 2); out.append(c)

    # 5: hunter — Охотник (arrow piercing skull)
    c = Cv(); draw_skull(c, 15.5, 15.5, 0.88)
    c.line(5, 26, 26, 5, 1.3, W3)
    c.poly([(27,4),(21,5),(26,10)], S4); c.poly([(4,27),(9,26),(5,22)], E2); out.append(c)

    # 6: combat_total_5k — Ветеран разлома (knight helm with gold crest)
    c = Cv()
    c.poly([(11,4),(20,4),(22,9),(9,9)], lambda x,y: G4 if y<6 else G2)
    c.disk(15.5, 15.5, 8.8, 9.2, lambda x,y,d: S4 if x<13 and y<14 else (S2 if x<18 else S0))
    c.rect(9, 14, 14, 3, INK); c.rect(14, 14, 3, 10, INK); c.put(15, 15, G3); out.append(c)

    # 7: combat_total_25k — Бич мифических тварей (horned demon skull split by gold sword)
    c = Cv()
    c.poly([(7,11),(4,4),(11,9)], B2); c.poly([(24,11),(27,4),(20,9)], B2)
    draw_skull(c, 15.5, 16, 0.82, (R0,R1,R2,R3,R4))
    draw_sword(c, 6, 26, 26, 6, (G1,G2,G3,G5)); c.spark(6, 7, 2); out.append(c)

    # 8: combat_crits_100 — Точно в цель (bullseye + lightning)
    c = Cv()
    c.disk(15.5, 15.5, 11, 11, R2); c.disk(15.5, 15.5, 7.6, 7.6, B4)
    c.disk(15.5, 15.5, 4.4, 4.4, R2); c.disk(15.5, 15.5, 1.8, 1.8, G5)
    c.line(25, 4, 15, 15, 1.4, G4); c.line(15, 15, 19, 17, 1.3, G5); c.line(19, 17, 9, 27, 1.3, G3); out.append(c)

    # 9: combat_dmg_100k — Сокрушитель (warhammer smashing rock)
    c = Cv()
    c.rrect(5, 22, 22, 6, 2, lambda x,y: S2 if x<16 else S0); c.line(14, 22, 17, 27, 1.0, INK)
    c.line(9, 23, 21, 9, 1.8, W2)
    c.rrect(13, 5, 13, 8, 2, lambda x,y: S4 if y<8 else (S2 if x<20 else S0))
    c.rect(18, 5, 3, 8, G3); c.spark(7, 8, 2); out.append(c)

    # ---------- ROW 2: RUNS & TRIALS (10) ----------
    # 10: first — Первый шаг (traveler boot)
    c = Cv()
    c.rrect(10, 6, 10, 14, 2, lambda x,y: W3 if x<14 else W1)
    c.rrect(8, 18, 17, 7, 3, lambda x,y: W3 if y<21 else W0)
    c.rect(10, 6, 10, 3, W4); c.rect(8, 24, 17, 2, INK2); c.spark(24, 9, 2); out.append(c)

    # 11: runs_10 — Закалённый путник (banner on spear)
    c = Cv()
    c.line(9, 4, 9, 28, 1.3, W3)
    c.poly([(11,6),(26,9),(22,14),(26,19),(11,19)], lambda x,y: R3 if y<11 else (R2 if y<16 else R1))
    c.disk(16, 12.5, 2.2, 2.2, G4); out.append(c)

    # 12: winner — Покоритель (golden trophy)
    c = Cv()
    c.rrect(9, 6, 14, 11, 3, lambda x,y: G4 if x<14 else (G3 if x<19 else G1))
    c.line(8, 9, 5, 12, 1.3, G2); c.line(5, 12, 9, 15, 1.3, G2)
    c.line(23, 9, 26, 12, 1.3, G2); c.line(26, 12, 22, 15, 1.3, G2)
    c.rect(14, 17, 4, 5, G2); c.rrect(9, 22, 14, 4, 1, lambda x,y: G3 if y<24 else G0); out.append(c)

    # 13: wins_5 — Чемпион арены (silver shield + laurel)
    c = Cv(); draw_laurel(c, E2, E3, E0); draw_shield(c, 15.5, 15.5, 7.5, 8.5, (S1,S2,S3), (G1,G2,G3,G4)); out.append(c)

    # 14: wins_20 — Легенда пантеона (gold wreath + ruby + ribbons)
    c = Cv()
    c.poly([(11,20),(8,28),(13,26)], R2); c.poly([(20,20),(23,28),(18,26)], R2)
    draw_laurel(c, G2, G3, G0); c.disk(15.5, 14.5, 5.5, 5.5, lambda x,y,d: G4 if d>0.55 else R2)
    c.put(14, 13, R4); c.spark(25, 6, 2); out.append(c)

    # 15: diff_2 — Испытание сложностью (bronze medal II)
    c = Cv(); c.disk(15.5, 16, 10, 10, lambda x,y,d: W4 if d>0.75 and y<16 else (W0 if d>0.75 else (W3 if x<15 else W2)))
    c.roman("II", 15.5, 16, G5, W0); out.append(c)

    # 16: diff_3 — Героический путь (silver shield III)
    c = Cv(); draw_shield(c, 15.5, 16, 9.8, 10.5, (S0,S1,S2), (S2,S3,S4,S4)); c.roman("III", 15.5, 15, G5, S0); out.append(c)

    # 17: diff_4 — Мифический триумф (amethyst crest IV)
    c = Cv(); draw_shield(c, 15.5, 16, 10, 10.8, (P0,P1,P2), (G1,G2,G3,G4)); c.roman("IV", 15.5, 15, G5, P0); c.spark(26, 6, 2); out.append(c)

    # 18: master — Мастер (divine radiant crown V)
    c = Cv()
    c.disk(15.5, 15.5, 12, 12, lambda x,y,d: G4 if d<0.45 else (G3 if d<0.75 else T))
    draw_crown(c, 23, 14); c.roman("V", 15.5, 16, G5, G0); c.spark(6, 6, 2); c.spark(25, 6, 2); out.append(c)

    # 19: steady — Без второго шанса (ruby heart inside shield)
    c = Cv(); draw_shield(c, 15.5, 16, 9.5, 10.5, (S0,S1,S2), (S2,S3,S4,S4))
    draw_heart(c, 15.5, 15.5, 4.8, 4.8); out.append(c)

    # ---------- ROW 3: HEROES (10) ----------
    # 20: hero_win_knight — Щит и меч
    c = Cv(); draw_shield(c, 15.5, 16.5, 9.5, 10, (U0,U1,U2), (G1,G2,G3,G4))
    draw_sword(c, 15.5, 25, 15.5, 5); out.append(c)

    # 21: hero_win_archer — Меткий глаз (bow + arrow)
    c = Cv()
    for a in range(-12, 13):
        ang = a * 0.11
        bx, by = 11 + math.cos(ang) * 9, 15.5 + math.sin(ang) * 11
        c.disk(bx, by, 1.4, 1.4, E2 if a < 0 else E1)
    c.line(12, 5, 12, 26, 0.8, B3)
    c.line(6, 15.5, 26, 15.5, 1.2, W3); c.poly([(28,15.5),(23,12.5),(23,18.5)], S4); out.append(c)

    # 22: hero_win_mage — Архимаг (wizard hat)
    c = Cv()
    c.disk(15.5, 23, 11.5, 3.6, lambda x,y,d: P3 if y<23 else P0)
    c.poly([(7,22),(17,4),(24,22)], lambda x,y: P3 if x<15 else (P2 if x<19 else P0))
    c.rect(9, 19, 14, 3, G3); c.spark(15, 14, 2); out.append(c)

    # 23: hero_win_druid — Хранитель рощи (wooden horned mask + green eyes)
    c = Cv()
    c.line(10, 9, 6, 4, 1.5, W3); c.line(21, 9, 25, 4, 1.5, W3)
    c.disk(15.5, 17, 8.2, 9.2, lambda x,y,d: W3 if x<14 else (W2 if x<19 else W0))
    c.disk(12, 15.5, 2.0, 1.6, E4); c.disk(19, 15.5, 2.0, 1.6, E4)
    c.disk(15.5, 22, 3.0, 1.6, E2); out.append(c)

    # 24: hero_win_berserker — Кровавая ярость (twin axes in fire)
    c = Cv(); draw_flame(c, 15.5, 16, 10.5, 11)
    c.line(7, 25, 23, 7, 1.4, W2); c.line(24, 25, 8, 7, 1.4, W2)
    c.disk(22, 9, 4.2, 3.4, S3); c.disk(9, 9, 4.2, 3.4, S3); c.spark(26, 6, 2); out.append(c)

    # 25: hero_win_assassin — Клинок из тени (teal curved dagger)
    c = Cv()
    c.disk(15.5, 16, 10, 10, lambda x,y,d: P0 if d>0.4 and d<0.85 else T)
    c.poly([(7,23),(14,14),(26,5),(20,17),(12,24)], lambda x,y: C4 if y<13 else C2)
    c.line(6, 25, 11, 20, 1.6, W1); c.spark(25, 6, 2); out.append(c)

    # 26: hero_win_necromancer — Повелитель костей (grimoire + green skull)
    c = Cv()
    c.rrect(7, 5, 18, 22, 2, lambda x,y: P0 if x<10 else (P1 if y>22 else P2))
    c.rect(7, 5, 3, 22, G2); c.rect(22, 7, 2, 18, B3)
    draw_skull(c, 16.5, 15, 0.56, (E0,E1,E2,E3,E4)); c.spark(25, 6, 2); out.append(c)

    # 27: hero_roster_3 — Отряд героев (3 weapons)
    c = Cv()
    draw_sword(c, 15.5, 26, 15.5, 5)
    c.line(6, 24, 24, 7, 1.3, E2); c.line(25, 24, 7, 7, 1.3, P3); c.disk(7, 7, 2.5, 2.5, P4); out.append(c)

    # 28: hero_active_5 — Мастер навыка (blue rune in gold ring)
    c = Cv()
    c.disk(15.5, 15.5, 10.5, 10.5, lambda x,y,d: G3 if d>0.65 else (U0 if d>0.4 else U2))
    c.spark(15.5, 15.5, 5, C4, U3); out.append(c)

    # 29: hero_active_10 — Абсолютная техника (blazing gold rune)
    c = Cv()
    c.disk(15.5, 15.5, 11.5, 11.5, lambda x,y,d: G4 if d>0.72 else (F1 if d>0.48 else G3))
    c.spark(15.5, 15.5, 6, G5, G4); c.spark(26, 6, 2); out.append(c)

    # ---------- ROW 4: PANTHEON & BUILDS (10) ----------
    # 30: pan_first — Искра благословения
    c = Cv()
    c.rrect(7, 21, 18, 6, 1, lambda x,y: S3 if y<23 else S1)
    c.spark(15.5, 12, 6, G5, G3); out.append(c)

    # 31: pan_three — Тройной союз (3 elemental orbs)
    c = Cv()
    c.disk(15.5, 9.5, 5.2, 5.2, lambda x,y,d: F4 if d<0.3 else F2)
    c.disk(9.5, 20.5, 5.2, 5.2, lambda x,y,d: C4 if d<0.3 else C2)
    c.disk(21.5, 20.5, 5.2, 5.2, lambda x,y,d: E4 if d<0.3 else E2); out.append(c)

    # 32: pan_full6 — Полный арсенал богов (hex ring + 6 gems)
    c = Cv()
    c.disk(15.5, 15.5, 10.2, 10.2, lambda x,y,d: G3 if d>0.55 else T)
    gems = [F2, C2, W3, E2, U3, G4]
    for i, gc in enumerate(gems):
        a = i * math.pi / 3
        c.disk(15.5 + math.cos(a)*8.2, 15.5 + math.sin(a)*8.2, 2.5, 2.5, gc)
    out.append(c)

    # 33: pan_lv5 — Пробуждение стихии (fire orb + up arrow)
    c = Cv()
    c.disk(15.5, 17, 8.2, 8.2, lambda x,y,d: F4 if d<0.35 else (F2 if d<0.75 else F0))
    c.poly([(15.5,4),(9,11),(13,11),(13,17),(18,17),(18,11),(22,11)], G4); out.append(c)

    # 34: pan_lv10 — Вершина стихии (crowned crystal + rays)
    c = Cv(); draw_crystal(c, 15.5, 18, 7.5, 9.5, (C0,C1,C2,C3,C4))
    draw_crown(c, 11, 7); c.spark(26, 7, 2); out.append(c)

    # 35: pan_weapon_10 — Легендарный клинок (enchanted golden sword)
    c = Cv(); draw_sword(c, 6, 26, 26, 6, (G1,G2,G4,G5), (U1,U2,C4)); c.spark(12, 9, 2); c.spark(22, 20, 2); out.append(c)

    # 36: pan_gods_3 — Совет трёх богов (3 intertwined rings)
    c = Cv()
    for cx, cy, col in [(15.5,10.5,F2),(10.5,19.5,C2),(20.5,19.5,G3)]:
        c.disk(cx, cy, 6.2, 6.2, lambda x,y,d,cc=col: cc if d>0.48 else T)
    out.append(c)

    # 37: pan_gods_4 — Гармония четырёх стихий (4-quadrant medallion)
    c = Cv()
    def quad(x, y, d):
        if d > 0.78: return G3
        if x < 15.5 and y < 15.5: return F2
        if x >= 15.5 and y < 15.5: return C2
        if x < 15.5 and y >= 15.5: return W2
        return E2
    c.disk(15.5, 15.5, 10.5, 10.5, quad); c.spark(15.5, 15.5, 3, G5, G4); out.append(c)

    # 38: pan_affinity — Избранник покровителя (twin stars in diamond)
    c = Cv(); draw_crystal(c, 15.5, 15.5, 10, 10, (G0,G1,G2,G3,G4))
    c.spark(12, 15.5, 3, G5, G4); c.spark(19, 15.5, 3, G5, G4); out.append(c)

    # 39: pan_passives_10 — Благословенный (scroll + clover)
    c = Cv()
    c.rrect(7, 6, 18, 20, 2, lambda x,y: B4 if y<10 else (B3 if y<22 else B1))
    c.rect(6, 5, 20, 3, W3); c.rect(6, 24, 20, 3, W2)
    for dx, dy in [(-2.5,-2.5),(2.5,-2.5),(-2.5,2.5),(2.5,2.5)]: c.disk(15.5+dx, 15.5+dy, 2.5, 2.5, E2)
    c.put(15.5, 15.5, E4); out.append(c)

    # ---------- ROW 5: WEALTH, LEVELS & UPGRADES (10) ----------
    # 40: lvl_10 — Быстрый рост (purple crystal + wings)
    c = Cv()
    for s in (-1, 1):
        c.line(15.5+s*5, 14, 15.5+s*11, 10, 1.8, B4)
        c.line(15.5+s*5, 17, 15.5+s*10, 15, 1.5, B3)
    draw_crystal(c, 15.5, 16, 6.5, 10, (P0,P1,P2,P3,P4)); out.append(c)

    # 41: lvl_20 — Мастерство боя (twin crystals + star)
    c = Cv(); draw_crystal(c, 11, 17, 5.5, 9, (P0,P1,P2,P3,P4)); draw_crystal(c, 20, 16, 6.2, 10.5, (U0,U1,U2,U3,U4))
    c.spark(15.5, 11, 3, G5, G4); out.append(c)

    # 42: lvl_35 — Вознесение (ascending golden silhouette in light beam)
    c = Cv()
    c.rect(11, 3, 10, 26, G4); c.rect(13, 3, 6, 26, G5)
    c.disk(15.5, 10, 3.0, 3.0, G2); c.poly([(11,22),(15.5,12),(20,22)], G2)
    c.spark(7, 8, 2); c.spark(24, 8, 2); out.append(c)

    # 43: gold_run_300 — Звонкий мешок
    c = Cv()
    c.disk(15.5, 8, 4.5, 3.2, G3); c.rect(10, 11, 12, 2, G4)
    c.disk(15.5, 20, 9.2, 7.6, lambda x,y,d: W3 if x<14 else (W2 if x<19 else W0)); out.append(c)

    # 44: gold_run_1500 — Золотая лихорадка (gold bars + coins)
    c = Cv()
    c.poly([(5,25),(8,19),(18,19),(21,25)], lambda x,y: G4 if y<21 else G2)
    c.poly([(11,25),(14,19),(24,19),(27,25)], lambda x,y: G3 if y<21 else G1)
    c.poly([(9,19),(12,13),(20,13),(23,19)], lambda x,y: G5 if y<15 else G3)
    c.spark(8, 9, 2); c.spark(24, 9, 2); out.append(c)

    # 45: gold_bank_2k — Казначей (open chest + gold)
    c = Cv(); draw_chest(c, open_lid=True, royal=False); out.append(c)

    # 46: gold_bank_15k — Золотой барон (royal chest + crown)
    c = Cv(); draw_chest(c, open_lid=True, royal=True); draw_crown(c, 11, 6); c.spark(26, 6, 2); out.append(c)

    # 47: upg_5 — Первые вложения (forge hammer)
    c = Cv()
    c.line(8, 25, 21, 11, 1.8, W2)
    c.rrect(15, 6, 11, 7, 2, lambda x,y: S4 if y<9 else S1); c.spark(11, 10, 2); out.append(c)

    # 48: upg_25 — Кузница силы (anvil + fire)
    c = Cv(); draw_flame(c, 15.5, 11, 6.5, 7)
    c.rrect(5, 16, 22, 4, 1, S3); c.rect(11, 20, 10, 4, S1); c.rrect(7, 24, 18, 4, 1, S2); out.append(c)

    # 49: upg_60 — Совершенный воин (golden breastplate + rune)
    c = Cv()
    c.poly([(7,7),(12,6),(15.5,9),(19,6),(24,7),(26,15),(22,25),(9,25),(5,15)],
           lambda x,y: G4 if x<14 and y<15 else (G3 if x<19 else G1))
    c.spark(15.5, 15, 3, C4, C2); out.append(c)

    # ---------- ROW 6: RARE & LEGENDARY (10) ----------
    # 50: rare_fire_win — Огненное крещение (volcano)
    c = Cv()
    draw_flame(c, 15.5, 11, 6.5, 7)
    c.poly([(4,27),(11,13),(20,13),(27,27)], lambda x,y: W1 if x<16 else W0)
    c.line(15.5, 13, 13, 25, 1.4, F3); c.line(15.5, 13, 19, 24, 1.2, F2); c.spark(26, 6, 2); out.append(c)

    # 51: rare_sky_win — Повелитель небес (wings + floating island)
    c = Cv()
    for s in (-1, 1):
        c.line(15.5+s*3, 13, 15.5+s*12, 6, 2.2, G4)
        c.line(15.5+s*3, 16, 15.5+s*10, 11, 1.8, G3)
    c.disk(15.5, 20, 8.5, 3.2, E2); c.poly([(8,21),(15.5,28),(23,21)], W2); c.spark(15.5, 6, 2); out.append(c)

    # 52: rare_storm_win — Рождённый в грозе (storm cloud + lightning)
    c = Cv()
    c.disk(11, 12, 5.5, 4.5, S2); c.disk(20, 12, 5.5, 4.5, S1); c.disk(15.5, 9.5, 6, 4.8, S3)
    c.line(17, 13, 12, 20, 1.7, G5); c.line(12, 20, 18, 20, 1.5, G4); c.line(18, 20, 13, 28, 1.6, G3); out.append(c)

    # 53: rare_blizzard_win — Сердце метели (6-point ice snowflake)
    c = Cv()
    for i in range(6):
        a = i * math.pi / 3
        c.line(15.5, 15.5, 15.5+math.cos(a)*11, 15.5+math.sin(a)*11, 1.2, C3)
        mx, my = 15.5+math.cos(a)*7, 15.5+math.sin(a)*7
        for da in (-0.6, 0.6):
            c.line(mx, my, mx+math.cos(a+da)*3.5, my+math.sin(a+da)*3.5, 0.9, C4)
    c.disk(15.5, 15.5, 3.0, 3.0, C4); out.append(c)

    # 54: rare_heat_3 — Искра накала (triple flame)
    c = Cv(); draw_flame(c, 9.5, 19, 4.5, 7); draw_flame(c, 21.5, 19, 4.5, 7); draw_flame(c, 15.5, 16, 6.2, 10)
    c.spark(15.5, 5, 2); out.append(c)

    # 55: rare_heat_5 — Адское пекло (horned flaming skull in lava ring)
    c = Cv()
    c.disk(15.5, 16, 12, 12, lambda x,y,d: F3 if d>0.72 else T)
    draw_flame(c, 15.5, 14, 9.5, 11)
    draw_skull(c, 15.5, 17, 0.72, (F0,F1,F3,F4,G5)); c.spark(26, 6, 2); out.append(c)

    # 56: rare_untouchable — Неприкасаемый (radiant crystal barrier shield)
    c = Cv(); draw_shield(c, 15.5, 16, 10, 11, (C1,C2,C4), (G2,G3,G4,G5))
    c.spark(15.5, 14, 4, G5, C4); c.spark(7, 7, 2); c.spark(24, 7, 2); out.append(c)

    # 57: rare_monogod — Фанатик одной стихии (glowing obelisk)
    c = Cv()
    c.disk(15.5, 15.5, 11, 11, lambda x,y,d: P2 if d>0.7 else T)
    c.poly([(15.5,4),(20,10),(21,27),(10,27),(11,10)], lambda x,y: P4 if x<15 else P1)
    c.spark(15.5, 12, 3, G5, G3); out.append(c)

    # 58: rare_dmg_500k — Катаклизм (blazing meteor impact)
    c = Cv()
    c.line(6, 6, 20, 20, 3.2, lambda x,y,t,d: F4 if d<1.2 else F2)
    c.disk(20, 20, 6.2, 6.2, lambda x,y,d: F4 if d<0.4 else (F1 if d<0.8 else W0))
    c.rrect(4, 24, 24, 4, 1, F2); c.spark(8, 21, 2); c.spark(26, 10, 2); out.append(c)

    # 59: rare_collector_45 — Хранитель Миффолла (Mythfall celestial artifact crest)
    c = Cv()
    draw_laurel(c, G2, G4, G0)
    draw_crystal(c, 15.5, 15.5, 7.8, 10.5, (P1,P2,P3,G4,G5))
    draw_crown(c, 9, 5)
    c.spark(15.5, 15.5, 3, G5, G4); c.spark(6, 6, 2); c.spark(25, 6, 2); out.append(c)

    assert len(out) == 60, f"Expected 60 icons, got {len(out)}"
    for cv in out:
        cv.outline()
    return out


def to_monochrome_64(col, bevel=0.0):
    """Map any RGBA color to a smooth 12-tone engraved gold/bronze monochrome ramp."""
    r, g, b, a = col
    if a == 0:
        return T
    if col == INK or col == INK2:
        return col
    lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
    lum = max(0.0, min(1.0, lum + bevel))
    # Smooth 12-tone engraved gold/ivory monochrome ramp
    ramp = [
        (56,  36,  22, 255),
        (78,  52,  30, 255),
        (102, 68,  36, 255),
        (126, 86,  44, 255),
        (150, 106, 52, 255),
        (174, 126, 62, 255),
        (198, 148, 74, 255),
        (218, 170, 90, 255),
        (234, 194, 114, 255),
        (246, 218, 148, 255),
        (252, 236, 186, 255),
        (255, 250, 224, 255),
    ]
    idx = min(len(ramp) - 1, max(0, int(lum * len(ramp))))
    return ramp[idx]


def main():
    icons = build_icons()
    cols, rows, cell = 10, 6, 64
    sheet = Image.new("RGBA", (cols * cell, rows * cell), (0, 0, 0, 0))
    px = sheet.load()
    for idx, cv in enumerate(icons):
        ox = (idx % cols) * cell
        oy = (idx // cols) * cell
        # Subtle 64x64 relief bevel (top-left light, bottom-right shadow)
        for y in range(64):
            for x in range(64):
                col = cv.g[y][x]
                if col[3] == 0:
                    continue
                bevel = 0.0
                if col != INK and col != INK2:
                    tl = cv.g[y - 1][x - 1] if (x > 0 and y > 0) else T
                    br = cv.g[y + 1][x + 1] if (x < 63 and y < 63) else T
                    if tl == INK or tl[3] == 0:
                        bevel += 0.10
                    if br == INK or br[3] == 0:
                        bevel -= 0.11
                    bevel += (0.5 - y / 64.0) * 0.06
                px[ox + x, oy + y] = to_monochrome_64(col, bevel)
    OUT_WEBP.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT_WEBP, "WEBP", lossless=True, quality=100, method=6)

    PREV_PNG.parent.mkdir(parents=True, exist_ok=True)
    bg = Image.new("RGBA", sheet.size, (26, 19, 17, 255))
    bg.alpha_composite(sheet)
    bg.save(PREV_PNG, "PNG")
    print(f"Built 64-bit monochrome {OUT_WEBP} ({OUT_WEBP.stat().st_size/1024:.1f} KB, 60 icons @ 64x64) and preview {PREV_PNG}")


if __name__ == "__main__":
    main()
