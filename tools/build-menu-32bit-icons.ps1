Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Imaging;

public class MenuIcons32 {
  static Color C(int r, int g, int b, int a = 255) { return Color.FromArgb(a, r, g, b); }

  // Unified rich 32-bit RPG palette
  static readonly Color INK     = C(22, 14, 20);
  static readonly Color INK2    = C(44, 30, 38);

  // Gold (6 tones)
  static readonly Color G_DARK  = C(118, 66, 14);
  static readonly Color G_SHAD  = C(168, 102, 22);
  static readonly Color G_MID   = C(224, 158, 36);
  static readonly Color G_LIGHT = C(252, 206, 62);
  static readonly Color G_HI    = C(255, 240, 148);
  static readonly Color G_SPEC  = C(255, 252, 224);

  // Wood / Leather (5 tones)
  static readonly Color W_DARK  = C(64, 34, 18);
  static readonly Color W_SHAD  = C(104, 58, 28);
  static readonly Color W_MID   = C(148, 88, 44);
  static readonly Color W_LIGHT = C(192, 126, 68);
  static readonly Color W_HI    = C(226, 168, 108);

  // Bone / Ivory (5 tones)
  static readonly Color B_DARK  = C(116, 104, 98);
  static readonly Color B_SHAD  = C(164, 152, 142);
  static readonly Color B_MID   = C(216, 206, 194);
  static readonly Color B_LIGHT = C(242, 236, 224);
  static readonly Color B_HI    = C(255, 252, 246);

  // Steel (5 tones)
  static readonly Color S_DARK  = C(54, 62, 82);
  static readonly Color S_SHAD  = C(88, 100, 124);
  static readonly Color S_MID   = C(134, 150, 178);
  static readonly Color S_LIGHT = C(186, 204, 228);
  static readonly Color S_HI    = C(232, 244, 255);

  // Cyan / Glass / Sand (5 tones)
  static readonly Color C_DARK  = C(24, 96, 122);
  static readonly Color C_SHAD  = C(40, 150, 176);
  static readonly Color C_MID   = C(78, 206, 222);
  static readonly Color C_LIGHT = C(152, 240, 248);
  static readonly Color C_HI    = C(226, 252, 255);

  // Purple Arcane (5 tones)
  static readonly Color P_DARK  = C(64, 28, 118);
  static readonly Color P_SHAD  = C(108, 48, 178);
  static readonly Color P_MID   = C(162, 88, 234);
  static readonly Color P_LIGHT = C(214, 156, 255);
  static readonly Color P_HI    = C(246, 226, 255);

  // Blue Die (5 tones)
  static readonly Color U_DARK  = C(26, 62, 128);
  static readonly Color U_SHAD  = C(44, 102, 188);
  static readonly Color U_MID   = C(76, 150, 234);
  static readonly Color U_LIGHT = C(136, 202, 255);
  static readonly Color U_HI    = C(214, 240, 255);

  // Ruby Red (5 tones)
  static readonly Color R_DARK  = C(110, 18, 28);
  static readonly Color R_SHAD  = C(168, 32, 40);
  static readonly Color R_MID   = C(224, 58, 60);
  static readonly Color R_LIGHT = C(252, 118, 104);
  static readonly Color R_HI    = C(255, 198, 182);

  // Emerald Green (5 tones)
  static readonly Color E_DARK  = C(22, 88, 36);
  static readonly Color E_SHAD  = C(42, 140, 52);
  static readonly Color E_MID   = C(82, 196, 78);
  static readonly Color E_LIGHT = C(152, 238, 118);
  static readonly Color E_HI    = C(222, 255, 196);

  class Canvas32 {
    public Color[,] px = new Color[32, 32];
    public Canvas32() {
      for (int y = 0; y < 32; y++)
        for (int x = 0; x < 32; x++) px[x, y] = Color.Transparent;
    }
    public void Put(int x, int y, Color c) {
      if (x >= 1 && x <= 30 && y >= 1 && y <= 30) px[x, y] = c;
    }
    public void PutRaw(int x, int y, Color c) {
      if (x >= 0 && x <= 31 && y >= 0 && y <= 31) px[x, y] = c;
    }
    public bool Filled(int x, int y) {
      return x >= 0 && x < 32 && y >= 0 && y < 32 && px[x, y].A > 0;
    }
    public void Rect(int x0, int y0, int w, int h, Color c) {
      for (int y = y0; y < y0 + h; y++)
        for (int x = x0; x < x0 + w; x++) Put(x, y, c);
    }
    public void Disk(double cx, double cy, double rx, double ry, Func<int, int, double, Color> shade) {
      for (int y = 1; y <= 30; y++) {
        for (int x = 1; x <= 30; x++) {
          double dx = (x - cx) / rx, dy = (y - cy) / ry;
          double d = dx * dx + dy * dy;
          if (d <= 1.0) Put(x, y, shade(x, y, d));
        }
      }
    }
    public void RoundRect(int x0, int y0, int w, int h, int rad, Func<int, int, Color> shade) {
      for (int y = y0; y < y0 + h; y++) {
        for (int x = x0; x < x0 + w; x++) {
          int rx = Math.Max(0, Math.Max(x0 + rad - x, x - (x0 + w - 1 - rad)));
          int ry = Math.Max(0, Math.Max(y0 + rad - y, y - (y0 + h - 1 - rad)));
          if (rx * rx + ry * ry <= rad * rad + 0.5) Put(x, y, shade(x, y));
        }
      }
    }
    public void Outline() {
      var copy = (Color[,])px.Clone();
      int[] dx = {1,-1,0,0};
      int[] dy = {0,0,1,-1};
      for (int y = 0; y < 32; y++) {
        for (int x = 0; x < 32; x++) {
          if (copy[x, y].A > 0) continue;
          for (int d = 0; d < 4; d++) {
            int nx = x + dx[d], ny = y + dy[d];
            if (nx >= 0 && nx < 32 && ny >= 0 && ny < 32 && copy[nx, ny].A > 0) {
              px[x, y] = INK;
              break;
            }
          }
        }
      }
    }
  }

  // 0: Hourglass (menu_time)
  static Canvas32 DrawHourglass() {
    var c = new Canvas32();
    // Wooden/gold top & bottom caps
    for (int y = 3; y <= 6; y++)
      for (int x = 6; x <= 25; x++)
        c.Put(x, y, y == 3 ? (x < 20 ? G_HI : G_LIGHT) : y == 4 ? (x < 18 ? G_LIGHT : G_MID) : y == 5 ? G_MID : G_DARK);
    for (int y = 25; y <= 28; y++)
      for (int x = 6; x <= 25; x++)
        c.Put(x, y, y == 25 ? G_HI : y == 26 ? (x < 19 ? G_LIGHT : G_MID) : y == 27 ? G_SHAD : G_DARK);
    // Side brass pillars
    for (int y = 7; y <= 24; y++) {
      c.Put(7, y, W_LIGHT); c.Put(8, y, W_MID); c.Put(9, y, W_DARK);
      c.Put(22, y, W_LIGHT); c.Put(23, y, W_MID); c.Put(24, y, W_DARK);
    }
    // Decorative rings on pillars
    for (int ry = 15; ry <= 16; ry++) {
      c.Put(6, ry, G_LIGHT); c.Put(7, ry, G_HI); c.Put(8, ry, G_MID); c.Put(9, ry, G_DARK);
      c.Put(22, ry, G_LIGHT); c.Put(23, ry, G_HI); c.Put(24, ry, G_MID); c.Put(25, ry, G_DARK);
    }
    // Glass bulb (pinched in middle)
    for (int y = 7; y <= 24; y++) {
      double t = Math.Abs(y - 15.5) / 8.5; // 0 at waist, 1 at ends
      double halfW = 1.2 + Math.Pow(t, 0.72) * 5.2;
      int xL = (int)Math.Round(15.5 - halfW);
      int xR = (int)Math.Round(15.5 + halfW);
      for (int x = xL; x <= xR; x++) {
        bool edge = (x == xL || x == xR);
        if (edge) {
          c.Put(x, y, x < 16 ? C_LIGHT : C_DARK);
        } else if (y >= 10 && y <= 14) {
          // Top sand pool
          c.Put(x, y, y == 10 ? C_LIGHT : (x < 15 ? C_MID : C_SHAD));
        } else if (y >= 15 && y <= 20 && (x == 15 || x == 16)) {
          // Falling sand stream
          c.Put(x, y, x == 15 ? C_LIGHT : C_MID);
        } else if (y >= 21 && y <= 24) {
          // Bottom sand mound
          int mound = (y - 20) * 2;
          if (Math.Abs(x - 15.5) <= mound + 1) c.Put(x, y, y == 21 ? C_HI : (x < 16 ? C_MID : C_SHAD));
          else c.Put(x, y, C(34, 62, 82));
        } else {
          // Empty dark-tinted glass interior + bright specular streak on left
          c.Put(x, y, (x == xL + 1 && y >= 8 && y <= 12) ? C_HI : C(36, 68, 90));
        }
      }
    }
    c.Outline();
    return c;
  }

  // 1: Skull (menu_kills)
  static Canvas32 DrawSkull() {
    var c = new Canvas32();
    // Cranium dome
    c.Disk(15.5, 13.0, 10.2, 9.2, (x, y, d) => {
      double lum = (16 - x) * 0.04 + (14 - y) * 0.05;
      if (d > 0.78 && x > 16) return B_DARK;
      if (d > 0.62 && (x > 16 || y > 15)) return B_SHAD;
      if (lum > 0.36) return B_HI;
      if (lum > 0.12) return B_LIGHT;
      return B_MID;
    });
    // Cheekbones & upper jaw
    c.RoundRect(9, 18, 14, 7, 2, (x, y) => x < 14 ? B_LIGHT : x < 20 ? B_MID : B_SHAD);
    // Teeth row with dark gaps
    for (int y = 24; y <= 27; y++) {
      for (int x = 10; x <= 21; x++) {
        if (x == 13 || x == 16 || x == 19) c.Put(x, y, y == 24 ? B_DARK : INK);
        else c.Put(x, y, y == 27 ? B_SHAD : (x < 15 ? B_LIGHT : B_MID));
      }
    }
    // Deep eye sockets with subtle rim
    c.Disk(11.3, 14.5, 2.7, 2.9, (x, y, d) => d > 0.72 && y > 15 ? INK2 : INK);
    c.Disk(19.7, 14.5, 2.7, 2.9, (x, y, d) => d > 0.72 && y > 15 ? INK2 : INK);
    // Nasal cavity
    c.Put(15, 19, INK); c.Put(16, 19, INK);
    c.Put(14, 20, INK); c.Put(15, 20, INK2); c.Put(16, 20, INK2); c.Put(17, 20, INK);
    c.Put(14, 21, INK); c.Put(17, 21, INK);
    // Subtle crack on forehead
    c.Put(18, 6, B_SHAD); c.Put(19, 7, B_DARK); c.Put(18, 8, B_SHAD);
    c.Outline();
    return c;
  }

  // 2: Arcane Level Crystal Star (menu_level)
  static Canvas32 DrawLevelCrystal() {
    var c = new Canvas32();
    // Faceted elongated diamond crystal
    for (int y = 3; y <= 28; y++) {
      double t = y <= 15 ? (y - 3) / 12.0 : (28 - y) / 13.0;
      int halfW = (int)Math.Round(1.0 + t * 9.5);
      for (int x = 16 - halfW; x <= 15 + halfW; x++) {
        bool left = x < 16;
        bool upper = y < 16;
        bool inner = Math.Abs(x - 15.5) < halfW * 0.48 && y > 7 && y < 24;
        if (inner) c.Put(x, y, upper ? (left ? P_HI : P_LIGHT) : (left ? P_LIGHT : P_MID));
        else if (upper && left) c.Put(x, y, P_LIGHT);
        else if (upper && !left) c.Put(x, y, P_MID);
        else if (!upper && left) c.Put(x, y, P_SHAD);
        else c.Put(x, y, P_DARK);
      }
    }
    // Golden 4-point star emblem gleaming in the center
    for (int d = -4; d <= 4; d++) {
      c.Put(15 + d, 15, Math.Abs(d) <= 1 ? G_SPEC : G_LIGHT);
      c.Put(16 + d, 15, Math.Abs(d) <= 1 ? G_SPEC : G_LIGHT);
      c.Put(15, 15 + d, Math.Abs(d) <= 1 ? G_SPEC : G_LIGHT);
      c.Put(16, 15 + d, Math.Abs(d) <= 1 ? G_SPEC : G_LIGHT);
    }
    c.Rect(14, 14, 4, 3, G_HI);
    c.Put(15, 15, G_SPEC); c.Put(16, 15, G_SPEC);
    // Corner sparkle
    c.Put(25, 6, G_HI); c.Put(24, 6, G_LIGHT); c.Put(26, 6, G_LIGHT); c.Put(25, 5, G_LIGHT); c.Put(25, 7, G_LIGHT);
    c.Outline();
    return c;
  }

  // 3: Gold Pouch (menu_gold)
  static Canvas32 DrawGoldPouch() {
    var c = new Canvas32();
    // Overflowing gold coins at the top with crisp coin rims
    c.Disk(11.8, 8.6, 3.3, 2.8, (x, y, d) => d > 0.72 ? G_DARK : (y < 8 ? G_HI : (x < 12 ? G_LIGHT : G_MID)));
    c.Disk(19.4, 8.6, 3.3, 2.8, (x, y, d) => d > 0.72 ? G_DARK : (y < 8 ? G_HI : (x < 19 ? G_LIGHT : G_SHAD)));
    c.Disk(15.6, 6.8, 3.6, 2.9, (x, y, d) => d > 0.70 ? G_DARK : (y < 6 ? G_SPEC : (x < 16 ? G_HI : G_LIGHT)));
    // Leather pouch rim behind coins
    c.Rect(10, 10, 12, 2, W_DARK);
    // Rope tie at neck
    for (int x = 10; x <= 21; x++) {
      c.Put(x, 12, (x % 2 == 0) ? G_LIGHT : G_MID);
      c.Put(x, 13, G_DARK);
    }
    // Hanging rope tail
    c.Put(20, 14, G_LIGHT); c.Put(21, 15, G_MID); c.Put(21, 16, G_SHAD);
    // Plump leather pouch belly
    c.Disk(15.5, 21.0, 10.0, 8.2, (x, y, d) => {
      if (y < 14) return W_SHAD;
      double lum = (13 - x) * 0.055 + (17 - y) * 0.045;
      if (d > 0.72 && (x > 16 || y > 23)) return W_DARK;
      if (y >= 26) return W_DARK;
      if (lum > 0.34) return W_HI;
      if (lum > 0.14) return W_LIGHT;
      if (lum > -0.14) return W_MID;
      return W_SHAD;
    });
    // Stitch/fold accents on pouch
    c.Put(12, 15, W_DARK); c.Put(11, 16, W_DARK);
    c.Put(19, 15, W_DARK); c.Put(20, 16, W_DARK);
    c.Outline();
    return c;
  }

  // 4: Treasure Chest (menu_chest)
  static Canvas32 DrawChest() {
    var c = new Canvas32();
    // Lid (rounded top)
    c.RoundRect(4, 6, 24, 9, 3, (x, y) => {
      bool band = (x <= 6 || x >= 25 || (x >= 10 && x <= 11) || (x >= 20 && x <= 21));
      if (band) return y <= 8 ? G_HI : (y <= 11 ? G_LIGHT : G_MID);
      if (y == 6) return W_HI;
      if (y == 7 || y == 8) return W_LIGHT;
      if (y == 10 || y == 13) return W_DARK; // wood plank seams
      return W_MID;
    });
    // Gold horizontal trim bar
    for (int x = 4; x <= 27; x++) {
      c.Put(x, 14, G_HI);
      c.Put(x, 15, G_MID);
      c.Put(x, 16, G_DARK);
    }
    // Chest body
    c.RoundRect(5, 16, 22, 11, 2, (x, y) => {
      bool band = (x <= 6 || x >= 25 || (x >= 10 && x <= 11) || (x >= 20 && x <= 21));
      if (band) return y >= 25 ? G_DARK : (x < 16 ? G_LIGHT : G_MID);
      if (y == 20 || y == 24) return W_DARK;
      if (y >= 25) return W_DARK;
      return x < 16 ? W_MID : W_SHAD;
    });
    // Center golden clasp + keyhole
    c.Rect(13, 13, 6, 7, G_MID);
    c.Rect(14, 13, 4, 2, G_HI);
    c.Rect(13, 19, 6, 1, G_DARK);
    c.Put(15, 16, INK); c.Put(16, 16, INK); c.Put(15, 17, INK); c.Put(16, 17, INK);
    c.Outline();
    return c;
  }

  // 5: Play Triangle (menu_play)
  static Canvas32 DrawPlay() {
    var c = new Canvas32();
    for (int y = 4; y <= 27; y++) {
      double dist = Math.Abs(y - 15.5) / 11.5;
      int xR = (int)Math.Round(27 - dist * 19.5);
      for (int x = 7; x <= xR; x++) {
        bool bevelTop = (y <= 7 || x == 7 || x == 8);
        bool bevelBot = (y >= 23 || x >= xR - 2);
        if (x == 7 && y < 22) c.Put(x, y, G_SPEC);
        else if (bevelTop && !bevelBot) c.Put(x, y, G_HI);
        else if (bevelBot) c.Put(x, y, y > 18 ? G_DARK : G_SHAD);
        else c.Put(x, y, y < 16 ? G_LIGHT : G_MID);
      }
    }
    c.Outline();
    return c;
  }

  // 6: Anvil + Hammer (menu_upgrades)
  static Canvas32 DrawUpgrades() {
    var c = new Canvas32();
    // Hammer handle (diagonal)
    for (int i = 0; i < 9; i++) {
      c.Put(15 + i, 14 - i, W_LIGHT);
      c.Put(16 + i, 14 - i, W_DARK);
    }
    // Golden hammer head
    c.RoundRect(16, 4, 10, 5, 1, (x, y) => y == 4 ? G_HI : y <= 6 ? G_LIGHT : y == 7 ? G_MID : G_DARK);
    // Anvil horn (left) & top face
    for (int y = 14; y <= 18; y++) {
      int xL = y == 14 ? 4 : y == 15 ? 3 : y == 16 ? 5 : y == 17 ? 8 : 10;
      for (int x = xL; x <= 26; x++) {
        c.Put(x, y, y == 14 ? S_HI : y == 15 ? S_LIGHT : y == 16 ? S_MID : S_SHAD);
      }
    }
    // Anvil waist
    c.Rect(11, 19, 11, 4, S_MID);
    c.Rect(11, 19, 3, 4, S_LIGHT);
    c.Rect(19, 19, 3, 4, S_DARK);
    // Anvil base
    c.RoundRect(7, 23, 19, 5, 1, (x, y) => y == 23 ? S_LIGHT : y <= 25 ? S_MID : S_DARK);
    c.Outline();
    return c;
  }

  // 7: Back Arrow (menu_back)
  static Canvas32 DrawBack() {
    var c = new Canvas32();
    // Arrowhead pointing left
    for (int y = 6; y <= 20; y++) {
      int dist = Math.Abs(y - 13);
      int xL = 4 + dist;
      for (int x = xL; x <= 14; x++) {
        c.Put(x, y, y < 11 ? G_HI : y <= 14 ? G_LIGHT : y <= 17 ? G_MID : G_SHAD);
      }
    }
    // Curved shaft curving down on right
    c.RoundRect(13, 10, 12, 6, 2, (x, y) => y == 10 ? G_HI : y <= 12 ? G_LIGHT : y <= 14 ? G_MID : G_SHAD);
    c.RoundRect(20, 12, 6, 13, 2, (x, y) => x <= 21 ? G_LIGHT : x <= 23 ? G_MID : G_DARK);
    c.RoundRect(16, 21, 9, 4, 1, (x, y) => y <= 22 ? G_MID : G_DARK);
    c.Outline();
    return c;
  }

  // 8: Exit Door (menu_quit)
  static Canvas32 DrawQuit() {
    var c = new Canvas32();
    // Stone arch frame
    c.RoundRect(4, 4, 18, 24, 5, (x, y) => (x < 12 && y < 12) ? S_LIGHT : (x > 18 ? S_DARK : S_MID));
    // Wooden door inside
    c.RoundRect(7, 7, 12, 20, 3, (x, y) => {
      if (x == 11 || x == 15) return W_DARK;
      return x < 12 ? W_LIGHT : W_MID;
    });
    // Door handle ring
    c.Rect(15, 16, 2, 2, G_LIGHT);
    // Bright green exit arrow pointing right
    c.Rect(16, 14, 7, 5, E_MID);
    c.Rect(16, 14, 7, 2, E_LIGHT);
    for (int y = 11; y <= 21; y++) {
      int dist = Math.Abs(y - 16);
      int xR = 28 - dist;
      for (int x = 22; x <= xR; x++) {
        c.Put(x, y, y < 15 ? E_HI : y <= 17 ? E_MID : E_DARK);
      }
    }
    c.Outline();
    return c;
  }

  // 9: Double Gold Coins (menu_double)
  static Canvas32 DrawDoubleCoins() {
    var c = new Canvas32();
    Action<double, double, double> drawCoin = (cx, cy, r) => {
      c.Disk(cx, cy, r, r, (x, y, d) => {
        if (d > 0.72) return (x < cx && y < cy) ? G_HI : G_DARK;
        if (d > 0.52) return (x < cx && y < cy) ? G_LIGHT : G_SHAD;
        return (x - cx + y - cy < -1.5) ? G_HI : (x < cx + 1 ? G_LIGHT : G_MID);
      });
      // Embossed inner shine
      c.Put((int)(cx - 2), (int)(cy - 2), G_SPEC);
      c.Put((int)(cx - 1), (int)(cy - 2), G_HI);
      c.Put((int)(cx - 2), (int)(cy - 1), G_HI);
    };
    drawCoin(12.2, 12.2, 7.6);
    drawCoin(19.6, 19.6, 7.6);
    // Sparkles
    c.Put(24, 7, G_SPEC); c.Put(23, 7, G_LIGHT); c.Put(25, 7, G_LIGHT); c.Put(24, 6, G_LIGHT); c.Put(24, 8, G_LIGHT);
    c.Put(7, 24, G_SPEC); c.Put(6, 24, G_LIGHT); c.Put(8, 24, G_LIGHT); c.Put(7, 23, G_LIGHT); c.Put(7, 25, G_LIGHT);
    c.Outline();
    return c;
  }

  // 10: Blue Die (menu_reroll_free)
  static Canvas32 DrawBlueDie() {
    var c = new Canvas32();
    c.RoundRect(5, 5, 22, 22, 4, (x, y) => {
      if (y <= 7 && x <= 23) return U_LIGHT;
      if (x <= 7 && y <= 23) return U_LIGHT;
      if (y >= 24 || x >= 24) return U_DARK;
      if (y >= 22 || x >= 22) return U_SHAD;
      return U_MID;
    });
    int[,] pips = { {10,10}, {21,10}, {15,15}, {10,21}, {21,21} };
    for (int i = 0; i < 5; i++) {
      int px = pips[i, 0], py = pips[i, 1];
      c.Rect(px - 1, py - 1, 3, 3, B_HI);
      c.Put(px + 1, py + 1, U_HI);
    }
    c.Outline();
    return c;
  }

  // 11: Gold Star Die (menu_reroll_ad)
  static Canvas32 DrawGoldDie() {
    var c = new Canvas32();
    c.RoundRect(5, 5, 22, 22, 4, (x, y) => {
      if (y <= 7 && x <= 23) return G_HI;
      if (x <= 7 && y <= 23) return G_HI;
      if (y >= 24 || x >= 24) return G_DARK;
      if (y >= 22 || x >= 22) return G_SHAD;
      return G_LIGHT;
    });
    // Crisp chunky 5-point ruby star in center
    for (int y = 9; y <= 23; y++) {
      for (int x = 9; x <= 23; x++) {
        double dx = x - 15.5, dy = y - 16.2;
        double ang = Math.Atan2(dy, dx) + Math.PI / 2;
        double r = Math.Sqrt(dx * dx + dy * dy);
        double starR = 4.2 + 2.3 * Math.Cos(5 * ang);
        if (r <= starR) {
          c.Put(x, y, r > starR - 0.9 ? R_DARK : (y < 15 ? R_LIGHT : (x < 16 ? R_MID : R_SHAD)));
        }
      }
    }
    c.Rect(14, 14, 3, 2, R_HI);
    c.Outline();
    return c;
  }

  // 12: Winged Ruby Heart (menu_revive)
  static Canvas32 DrawWingedHeart() {
    var c = new Canvas32();
    // Left & right angel wings
    for (int side = -1; side <= 1; side += 2) {
      int bx = side < 0 ? 11 : 20;
      for (int f = 0; f < 3; f++) {
        int wy = 10 + f * 3;
        int len = 7 - f;
        for (int i = 0; i < len; i++) {
          int x = bx + side * (i + 1);
          c.Put(x, wy, i > len - 3 ? B_HI : B_LIGHT);
          c.Put(x, wy + 1, f == 2 ? B_SHAD : B_MID);
        }
      }
    }
    // Center ruby heart
    for (int y = 9; y <= 25; y++) {
      for (int x = 8; x <= 23; x++) {
        double nx = (x - 15.5) / 6.2;
        double ny = -(y - 16.2) / 6.4;
        double val = Math.Pow(nx * nx + ny * ny - 1, 3) - nx * nx * ny * ny * ny;
        if (val <= 0) {
          if (x < 14 && y < 14) c.Put(x, y, R_HI);
          else if (x < 15 && y < 18) c.Put(x, y, R_LIGHT);
          else if (y > 20 || x > 18) c.Put(x, y, R_SHAD);
          else c.Put(x, y, R_MID);
        }
      }
    }
    c.Outline();
    return c;
  }

  // 13: Halo Gold Heart (menu_revive_ad)
  static Canvas32 DrawHaloHeart() {
    var c = new Canvas32();
    // Floating golden halo
    for (int x = 10; x <= 21; x++) {
      c.Put(x, 5, (x >= 12 && x <= 19) ? G_SPEC : G_HI);
      c.Put(x, 6, G_MID);
    }
    // Classic golden heart with crisp top cleft
    for (int y = 10; y <= 27; y++) {
      for (int x = 6; x <= 25; x++) {
        double nx = (x - 15.5) / 7.8;
        double ny = -(y - 18.0) / 7.2;
        double val = Math.Pow(nx * nx + ny * ny - 1, 3) - nx * nx * ny * ny * ny;
        if (val <= 0) {
          if (x < 14 && y < 16) c.Put(x, y, G_SPEC);
          else if (x < 15 && y < 20) c.Put(x, y, G_HI);
          else if (y > 22 || x > 19) c.Put(x, y, G_SHAD);
          else c.Put(x, y, G_LIGHT);
        }
      }
    }
    // Deepen top cleft clearly
    c.Put(15, 10, Color.Transparent); c.Put(16, 10, Color.Transparent);
    c.Put(15, 11, Color.Transparent); c.Put(16, 11, Color.Transparent);
    c.Outline();
    return c;
  }

  // 14: Green Checkmark (menu_ok)
  static Canvas32 DrawOk() {
    var c = new Canvas32();
    Action<double, double, double, double, double> seg = (x0, y0, x1, y1, rad) => {
      for (int y = 2; y <= 29; y++) {
        for (int x = 2; x <= 29; x++) {
          double vx = x1 - x0, vy = y1 - y0;
          double t = Math.Max(0, Math.Min(1, ((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy)));
          double px = x0 + t * vx, py = y0 + t * vy;
          double d = Math.Sqrt((x - px) * (x - px) + (y - py) * (y - py));
          if (d <= rad) {
            c.Put(x, y, (y < py - 0.8) ? E_HI : (y < py + 0.6 ? E_LIGHT : (y < py + 1.6 ? E_MID : E_DARK)));
          }
        }
      }
    };
    seg(6, 16, 13, 23, 2.7);
    seg(13, 23, 26, 8, 2.7);
    c.Outline();
    return c;
  }

  // 15: Red Cross (menu_cancel)
  static Canvas32 DrawCancel() {
    var c = new Canvas32();
    Action<double, double, double, double, double> seg = (x0, y0, x1, y1, rad) => {
      for (int y = 2; y <= 29; y++) {
        for (int x = 2; x <= 29; x++) {
          double vx = x1 - x0, vy = y1 - y0;
          double t = Math.Max(0, Math.Min(1, ((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy)));
          double px = x0 + t * vx, py = y0 + t * vy;
          double d = Math.Sqrt((x - px) * (x - px) + (y - py) * (y - py));
          if (d <= rad) {
            c.Put(x, y, (y < py - 0.8) ? R_HI : (y < py + 0.6 ? R_LIGHT : (y < py + 1.6 ? R_MID : R_DARK)));
          }
        }
      }
    };
    seg(7, 7, 24, 24, 2.8);
    seg(24, 7, 7, 24, 2.8);
    c.Outline();
    return c;
  }

  public static void Build(string outPng, string prevPng) {
    Func<Canvas32>[] builders = {
      DrawHourglass, DrawSkull, DrawLevelCrystal, DrawGoldPouch,
      DrawChest, DrawPlay, DrawUpgrades, DrawBack,
      DrawQuit, DrawDoubleCoins, DrawBlueDie, DrawGoldDie,
      DrawWingedHeart, DrawHaloHeart, DrawOk, DrawCancel
    };
    int cell = 64, scale = 2; // 32x32 logical pixels x2 = 64x64 crisp pixels
    using (var bmp = new Bitmap(4 * cell, 4 * cell, PixelFormat.Format32bppArgb)) {
      for (int i = 0; i < builders.Length; i++) {
        var cv = builders[i]();
        int ox = (i % 4) * cell, oy = (i / 4) * cell;
        for (int y = 0; y < 32; y++) {
          for (int x = 0; x < 32; x++) {
            Color col = cv.px[x, y];
            if (col.A == 0) continue;
            for (int dy = 0; dy < scale; dy++)
              for (int dx = 0; dx < scale; dx++)
                bmp.SetPixel(ox + x * scale + dx, oy + y * scale + dy, col);
          }
        }
      }
      bmp.Save(outPng, ImageFormat.Png);
      using (var prev = new Bitmap(bmp.Width, bmp.Height, PixelFormat.Format32bppArgb))
      using (var g = Graphics.FromImage(prev)) {
        g.Clear(Color.FromArgb(30, 23, 19));
        g.DrawImage(bmp, 0, 0);
        prev.Save(prevPng, ImageFormat.Png);
      }
    }
  }
}
"@

$outPng = "c:\Users\kvazirog\Desktop\Iproject\proj43\public\assets\icons\ui_menu_32bit_v01.png"
$prevPng = "C:\Users\kvazirog\.gemini\antigravity\brain\fc58b7ff-d1b1-448a-a359-522d6b7ae6db\scratch\ui_menu_32bit_preview.png"
New-Item -ItemType Directory -Force -Path (Split-Path $prevPng) | Out-Null
[MenuIcons32]::Build($outPng, $prevPng)
Write-Output "Built $outPng and $prevPng"
