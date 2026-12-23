"""One set of surfaces for everything people built, so the squad, its ship and its machines belong together."""
from kit import mat


def steel():
    return mat('steel', (0.085, 0.088, 0.092), 0.42, wear=(0.42, 0.42, 0.43), worn=0.55, dirt=0.35, bump=0.12, grain=150, edge=0.0025)


def poly():
    return mat('poly', (0.028, 0.03, 0.032), 0.62, wear=(0.13, 0.13, 0.13), worn=0.42, dirt=0.4, bump=0.35, grain=420, edge=0.003)


def rubber():
    return mat('rubber', (0.014, 0.014, 0.015), 0.85, dirt=0.35, bump=0.3, grain=300)


def paint(k=1.0):
    # drab ochre green, rubbed to primer and steel
    return mat(f'paint{k}', (0.135 * k, 0.128 * k, 0.088 * k), 0.66, wear=(0.36, 0.35, 0.33), worn=0.5, dirt=0.75, bump=0.12, grain=120, edge=0.006, var=0.35)


def hull():
    return mat('hull', (0.12, 0.125, 0.115), 0.62, wear=(0.38, 0.37, 0.35), worn=0.55, dirt=0.85, bump=0.12, grain=30, edge=0.02, var=0.45, panels=0.55)


def ochre():
    return mat('ochre', (0.46, 0.17, 0.035), 0.6, wear=(0.36, 0.34, 0.32), worn=0.62, dirt=0.6, bump=0.1, grain=90)


def bone_white():
    return mat('white', (0.5, 0.49, 0.45), 0.6, wear=(0.2, 0.2, 0.2), worn=0.5, dirt=0.8, bump=0.1, grain=90)


def cloth():
    return mat('cloth', (0.052, 0.05, 0.044), 0.93, dirt=0.65, dirtcol=(0.13, 0.095, 0.07), bump=0.5, grain=500, weave=260, var=0.5)


def glove():
    return mat('glove', (0.038, 0.034, 0.03), 0.8, dirt=0.55, dirtcol=(0.12, 0.09, 0.07), bump=0.55, grain=330, var=0.5)


def strap():
    return mat('strap', (0.075, 0.066, 0.046), 0.9, dirt=0.6, bump=0.4, grain=400, weave=420)


def visor():
    return mat('visor', (0.012, 0.014, 0.017), 0.07, dirt=0.12, bump=0.01, grain=30, var=0.1)


def glass():
    return mat('glass', (0.008, 0.012, 0.02), 0.05, dirt=0.0, bump=0.0, var=0.0)


def lamp(c=(1.0, 0.72, 0.36), e=0.8, name='lamp'):
    return mat(name, c, 0.4, dirt=0.0, bump=0.0, var=0.0, emit=e)
