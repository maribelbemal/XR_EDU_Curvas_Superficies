"""Genera las tarjetas para «AR tarjeta» (A4 vertical, veinte tarjetas para recortar).

Cada tarjeta lleva el marcador ArUco n.º 0 del diccionario ARUCO_MIP_36h12 con un cuadrado
negro de 4 cm; el tamaño debe coincidir con SHEET en docs/tarjeta.mjs.
Uso: python3 generar_tarjetas.py  (crea tarjetas_ar.tex; compílalo dos veces con pdflatex)
"""
import re
from pathlib import Path

AQUI = Path(__file__).parent
SIDE = 40.0                     # mm, lado del cuadrado negro
CARD_W, CARD_H = 50.0, 55.0     # mm, tamaño de cada tarjeta
COLS, ROWS = 4, 5

src = (AQUI / '../docs/vendor/aruco/aruco.js').read_text(encoding='utf8')
block = src[src.index('ARUCO_MIP_36h12'):]
code = re.findall(r'0x[0-9a-f]+', block[:block.index(']')])[0]
bits = format(int(code, 16), '036b')


def marker(cx, cy):
    m = SIDE / 8
    x0, y0 = cx - SIDE / 2, cy + SIDE / 2
    out = [f'\\fill[black] ({x0:.3f}mm,{y0 - SIDE:.3f}mm) rectangle ++({SIDE:.3f}mm,{SIDE:.3f}mm);']
    for r in range(6):
        for c in range(6):
            if bits[r * 6 + c] == '1':
                out.append(f'\\fill[white] ({x0 + (c + 1) * m:.3f}mm,{y0 - (r + 2) * m:.3f}mm) '
                           f'rectangle ++({m:.3f}mm,{m:.3f}mm);')
    return '\n'.join(out)


def card(x, y):
    """Tarjeta con la esquina inferior izquierda en (x, y), en mm desde el centro de la página."""
    cx, cy = x + CARD_W / 2, y + CARD_H - 5 - SIDE / 2
    return '\n'.join([
        f'\\draw[black!35,dashed,line width=.4pt] ({x:.1f}mm,{y:.1f}mm) rectangle ++({CARD_W:.1f}mm,{CARD_H:.1f}mm);',
        marker(cx, cy),
        f'\\node[font=\\sffamily\\fontsize{{5.5}}{{6}}\\selectfont,color=xteal] at ({cx:.1f}mm,{y + 4.2:.1f}mm) '
        '{Curvas y superficies \\textperiodcentered{} \\textbf{AR tarjeta}};',
    ])


x_start, y_start = -COLS * CARD_W / 2, -ROWS * CARD_H / 2 + 4
cards = '\n'.join(card(x_start + i * CARD_W, y_start + j * CARD_H) for j in range(ROWS) for i in range(COLS))

tex = r"""\documentclass{article}
\usepackage[a4paper,margin=0mm]{geometry}
\usepackage[T1]{fontenc}
\usepackage[utf8]{inputenc}
\usepackage{lmodern}
\usepackage{tikz}
\definecolor{xteal}{HTML}{9E1F24}
\pagestyle{empty}
\begin{document}
\begin{tikzpicture}[remember picture,overlay,shift={(current page.center)}]
%TARJETAS%
\node[font=\sffamily\scriptsize,color=black!60,align=center] at (0,-139.5mm) {Imprime a tamaño real (100\,\%, sin \guillemotleft Ajustar a la página\guillemotright): cada cuadrado negro debe medir 4\,cm. Recorta por la línea discontinua sin cortar el borde blanco.\\\textcopyright{} 2026 M. Isabel Berenguer \textperiodcentered{} Licencia CC BY-NC-SA 4.0 \textperiodcentered{} maribelbemal.github.io/XR\_EDU\_Curvas\_Superficies};
\end{tikzpicture}
\end{document}
""".replace('%TARJETAS%', cards)

(AQUI / 'tarjetas_ar.tex').write_text(tex, encoding='utf8')
print('tarjetas_ar.tex escrita')
