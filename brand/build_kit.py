"""뮤즈닷컴 로고 키트: 기호(컬러·단색·작은 크기용) + 둥근 한글 워드마크 + 가로/세로 조합을 SVG 로 만든다.
선은 모두 채운 도형(외곽선)으로 만들어 글꼴·선 두께 설정에 기대지 않는다."""
import math, os, sys

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

INK, BURGUNDY, GOLD, CREAM = "#1c1c22", "#8e1b2c", "#c99a2e", "#f7f4ee"
W = 16  # 기호·글자 공통 선 두께
R = W / 2


def f(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s == "-0" else s


def stadium(x1, y1, x2, y2, r=R):
    """둥근 끝 선분 하나를 채운 도형으로 (같은 방향으로 감아 겹치면 이음매 없이 합쳐진다)."""
    dx, dy = x2 - x1, y2 - y1
    L = math.hypot(dx, dy)
    if L == 0:
        return (f"M{f(x1 - r)} {f(y1)}A{f(r)} {f(r)} 0 1 1 {f(x1 + r)} {f(y1)}"
                f"A{f(r)} {f(r)} 0 1 1 {f(x1 - r)} {f(y1)}Z")
    nx, ny = -dy / L * r, dx / L * r  # 왼쪽 법선
    a = (x1 + nx, y1 + ny); b = (x2 + nx, y2 + ny)
    c = (x2 - nx, y2 - ny); d = (x1 - nx, y1 - ny)
    # 화면 기준 시계 방향으로 통일: 면적 부호 확인 후 필요하면 뒤집는다
    pts = [a, b, c, d]
    area = sum(pts[i][0] * pts[(i + 1) % 4][1] - pts[(i + 1) % 4][0] * pts[i][1] for i in range(4))
    if area < 0:
        a, b, c, d = d, c, b, a
    return (f"M{f(a[0])} {f(a[1])}L{f(b[0])} {f(b[1])}A{f(r)} {f(r)} 0 0 1 {f(c[0])} {f(c[1])}"
            f"L{f(d[0])} {f(d[1])}A{f(r)} {f(r)} 0 0 1 {f(a[0])} {f(a[1])}Z")


def polyline(points):
    return "".join(stadium(*points[i], *points[i + 1]) for i in range(len(points) - 1))


# ── 기호 ───────────────────────────────────────────────
# 두 겹 아치(반지름 44, 중심 (84,88)·(172,88)) = 뮤즈의 M. 선 두께 16, 가운데 골은 둥글게.
ARCH_OUTLINE = (
    "M32 216V88A52 52 0 0 1 128 60.29A52 52 0 0 1 224 88V216H208V88"
    "A36 36 0 0 0 136 88A8 8 0 0 1 120 88A36 36 0 0 0 48 88V216Z"
    "M24 208H232A8 8 0 0 1 232 224H24A8 8 0 0 1 24 208Z"
)
STAGE = "M40 216V88A44 44 0 0 1 128 88A44 44 0 0 1 216 88V216Z"
CURTAINS = ("M54 208V88A30 30 0 0 1 114 88C100 120 86 160 86 208Z"
            "M202 208V88A30 30 0 0 0 142 88C156 120 170 160 170 208Z")
# 별: 위로 1~2 단위 올려 광학 중심에 (무대 안쪽 빈 곳의 시각적 중심)
STAR = "M128 134Q131 155 152 158Q131 161 128 182Q125 161 104 158Q125 155 128 134Z"

# 작은 크기(16~48px)용: 선을 굵게(24), 막과 테두리 사이 틈을 없애고, 별을 크게
SMALL_OUTLINE = (
    "M28 216V92A48 48 0 0 1 124 92A4 4 0 0 0 132 92A48 48 0 0 1 228 92V216H204V92"
    "A24 24 0 0 0 156 92A28 28 0 0 1 100 92A24 24 0 0 0 52 92V216Z"
    "M16 204H240A12 12 0 0 1 240 228H16A12 12 0 0 1 16 204Z"
)
SMALL_STAGE = "M40 216V92A36 36 0 0 1 112 92A16 16 0 0 0 144 92A36 36 0 0 1 216 92V216Z"
SMALL_CURTAINS = ("M52 204V92A24 24 0 0 1 100 92C96 124 88 164 88 204Z"
                  "M204 204V92A24 24 0 0 0 156 92C160 124 168 164 168 204Z")
SMALL_STAR = "M128 124Q132 156 160 160Q132 164 128 196Q124 164 96 160Q124 156 128 124Z"


def symbol_group(outline_color=INK, stage=CREAM, small=False, mono=None):
    o, st, cu, sr = (SMALL_OUTLINE, SMALL_STAGE, SMALL_CURTAINS, SMALL_STAR) if small else (ARCH_OUTLINE, STAGE, CURTAINS, STAR)
    if mono:  # 단색: 무대 바탕 없이 테두리·막·별만 한 색으로
        return (f'<g id="symbol" fill="{mono}"><path d="{o}"/><path d="{cu}"/><path d="{sr}"/></g>')
    return (f'<g id="symbol">'
            + (f'<path fill="{stage}" d="{st}"/>' if stage else '') +
            f'<path fill="{BURGUNDY}" d="{cu}"/>'
            f'<path fill="{GOLD}" d="{sr}"/>'
            f'<path fill="{outline_color}" d="{o}"/></g>')


# ── 워드마크: 뮤즈닷컴 (글자 칸 112×128, 선 중심 좌표, 칸 간격 128) ──
def syll_mu(x):
    return (polyline([(x + 20, 8), (x + 92, 8), (x + 92, 56), (x + 20, 56), (x + 20, 8)])  # ㅁ
            + stadium(x + 8, 84, x + 104, 84)                                            # ㅠ 가로
            + stadium(x + 40, 84, x + 40, 120) + stadium(x + 72, 84, x + 72, 120))       # ㅠ 다리


def syll_jeu(x):
    s = math.tan(math.radians(30))  # 60° 다리
    return (stadium(x + 24, 8, x + 88, 8)                                       # ㅈ 가로
            + stadium(x + 56, 8, x + 56 - 64 * s, 72) + stadium(x + 56, 8, x + 56 + 64 * s, 72)
            + stadium(x + 8, 112, x + 104, 112))                                 # ㅡ


def syll_dat(x):
    s = math.tan(math.radians(30))
    return (polyline([(x + 56, 8), (x + 8, 8), (x + 8, 56), (x + 56, 56)])     # ㄷ
            + stadium(x + 84, 0, x + 84, 68) + stadium(x + 84, 32, x + 104, 32)  # ㅏ
            + stadium(x + 56, 84, x + 56 - 36 * s, 120) + stadium(x + 56, 84, x + 56 + 36 * s, 120))  # 받침 ㅅ


def syll_keom(x):
    return (polyline([(x + 8, 8), (x + 44, 8), (x + 44, 60)]) + stadium(x + 8, 32, x + 44, 32)  # ㅋ
            + stadium(x + 92, 0, x + 92, 68) + stadium(x + 70, 34, x + 92, 34)                # ㅓ
            + polyline([(x + 20, 88), (x + 92, 88), (x + 92, 120), (x + 20, 120), (x + 20, 88)]))  # 받침 ㅁ


def wordmark_d(x0=0, y0=0):
    d = syll_mu(x0) + syll_jeu(x0 + 128) + syll_dat(x0 + 256) + syll_keom(x0 + 384)
    return d, y0


WORD_W, WORD_H = 496, 128  # 선 바깥까지: x -8..504 → 아래에서 8 만큼 여유를 더한다


def wordmark_group(color, tx, ty, scale=1.0):
    d, _ = wordmark_d()
    return f'<g id="wordmark" fill="{color}" transform="translate({f(tx)} {f(ty)}) scale({f(scale)})"><path d="{d}"/></g>'


def svg(viewbox, body, title="뮤즈닷컴 로고"):
    w, h = viewbox.split()[2:]
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{viewbox}" width="{w}" height="{h}" role="img" '
            f'aria-labelledby="title"><title id="title">{title}</title>{body}</svg>\n')


def write(name, content):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
        fh.write(content)


# 기호
write("musedotcom-symbol.svg", svg("0 0 256 256", symbol_group()))
write("musedotcom-symbol-dark.svg", svg("0 0 256 256", symbol_group(outline_color=CREAM, stage=None)))
write("musedotcom-symbol-small.svg", svg("0 0 256 256", symbol_group(small=True)))
write("musedotcom-symbol-mono.svg", svg("0 0 256 256", symbol_group(mono=INK)))

# 글자: 기호 높이 188(36~224) 대비 글자 높이 136 (x-높이처럼 기호 가운데에 맞춘다)
# 가로 조합: 기호(24~232) + 간격 40 + 글자(외곽 -8..504, 높이 -8..128)
WS = 0.8  # 글자 크기 (선 두께 12.8 — 기호 16보다 조금 가늘게)
wx = 232 + 40 + 8 * WS
wy = 130 - (WORD_H / 2) * WS - 0  # 기호 시각 중심(130)에 맞춤
right = wx + (WORD_W + 8) * WS + 24
for suffix, oc, wc, st in [("", INK, INK, CREAM), ("-dark", CREAM, CREAM, None)]:
    write(f"musedotcom-horizontal{suffix}.svg",
          svg(f"0 0 {f(right)} 256", symbol_group(outline_color=oc, stage=st) + wordmark_group(wc, wx, wy, WS)))
write("musedotcom-horizontal-mono.svg",
      svg(f"0 0 {f(right)} 256", symbol_group(mono=INK) + wordmark_group(INK, wx, wy, WS)))

# 세로 조합: 기호 위, 글자 아래 가운데
WS2 = 0.6
SW = (WORD_W + 16) * WS2
width = max(SW, 256) + 48
sx = (width - 256) / 2
wx2 = (width - SW) / 2 + 8 * WS2
wy2 = 224 + 40 + 8 * WS2
height = wy2 + (WORD_H + 8) * WS2 + 24
for suffix, oc, wc in [("", INK, INK), ("-dark", CREAM, CREAM)]:
    st = None if suffix else CREAM
    body = f'<g transform="translate({f(sx)} 0)">{symbol_group(outline_color=oc, stage=st)}</g>' + wordmark_group(wc, wx2, wy2, WS2)
    write(f"musedotcom-stacked{suffix}.svg", svg(f"0 0 {f(width)} {f(height)}", body))

# 글자만
write("musedotcom-wordmark.svg", svg("-12 -12 520 152", wordmark_group(INK, 0, 0)))
print("ok", OUT)
