"""Gera assets/color-wheel.png (roda HSV, V=1). Mesma convenção de src/utils/color.ts:
vermelho à direita, matiz crescendo no sentido anti-horário, centro branco."""
import colorsys, math
from PIL import Image

N, SS = 1024, 2  # tamanho final e supersampling (borda suave)
M = N * SS
R = M / 2
img = Image.new("RGBA", (M, M), (0, 0, 0, 0))
px = img.load()
for y in range(M):
    for x in range(M):
        dx, dy = x + 0.5 - R, y + 0.5 - R
        d = math.hypot(dx, dy)
        if d > R:
            continue
        h = (math.degrees(math.atan2(-dy, dx)) + 360) % 360
        r, g, b = colorsys.hsv_to_rgb(h / 360, d / R, 1)
        px[x, y] = (round(r * 255), round(g * 255), round(b * 255), 255)
img.resize((N, N), Image.LANCZOS).save("assets/color-wheel.png", optimize=True)
