"""What the planet grows: wet flesh, plate, old bone, and the cold light inside it. No purple: raw liver, bruise and slate."""
from kit import mat


def meat():
    return mat('meat', (0.095, 0.030, 0.026), 0.34, dirt=0.45, dirtcol=(0.012, 0.006, 0.008), bump=0.25, grain=40, organic=9.0, var=0.6, veins=(3.1, (0.20, 0.085, 0.070)))


def rind():
    return mat('rind', (0.060, 0.046, 0.042), 0.55, wear=(0.17, 0.13, 0.105), worn=0.35, dirt=0.6, dirtcol=(0.010, 0.007, 0.008), bump=0.35, grain=60, organic=6.0, edge=0.02, var=0.6)


def chitin():
    return mat('chitin', (0.030, 0.028, 0.031), 0.36, wear=(0.16, 0.13, 0.11), worn=0.42, dirt=0.55, dirtcol=(0.050, 0.022, 0.016), bump=0.35, grain=70, organic=11.0, edge=0.012, var=0.5)


def bone():
    return mat('bone', (0.30, 0.262, 0.205), 0.62, wear=(0.46, 0.42, 0.35), worn=0.3, dirt=1.0, dirtcol=(0.055, 0.028, 0.020), bump=0.45, grain=46, edge=0.015, var=0.6)


def tooth():
    return mat('tooth', (0.36, 0.31, 0.24), 0.32, dirt=0.9, dirtcol=(0.10, 0.030, 0.020), bump=0.15, grain=80, var=0.5)


def yolk(e=0.75):
    return mat('yolk', (0.95, 0.42, 0.10), 0.22, dirt=0.0, bump=0.10, grain=24, var=0.8, emit=e, organic=7.0, veins=(5.0, (0.24, 0.035, 0.015)))


def cold(e=0.8):
    return mat('cold', (0.30, 0.95, 0.80), 0.25, dirt=0.0, bump=0.05, grain=30, var=0.6, emit=e)
