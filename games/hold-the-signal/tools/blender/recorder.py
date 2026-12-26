"""The camera every medic has to carry: a picture of each wound before it is touched. Doha's is turned up until it blinds.
Bones: 0 the thing itself, its handle running up +Z through a fist at the origin, 1 that fist and its arm."""
from kit import *
from paints import *
from rifle import hand, forearm


def mirror_steel():
    return mat('mirror', (.62, .64, .66), .16, dirt=.12, bump=.02, grain=40, var=.1)


def frosted():
    return mat('frosted', (.80, .84, .86), .34, dirt=.10, bump=.05, grain=260, var=.08)


def recorder(b=0):
    wh, po, st, ru, oc = bone_white(), poly(), steel(), rubber(), ochre()
    fo = lamp((.62, 1.0, .82), .38, 'foam')
    # handle: ribbed where the fingers go, a steel heel, the lead coming out of it
    loft(ru, [(-.062, ring(20, .0165, .0195, 0, 0, 3)), (-.050, ring(20, .0175, .0205, 0, 0, 3)), (.055, ring(20, .0165, .0195, 0, 0, 3)), (.074, ring(20, .0190, .0215, 0, 0, 3))], b, bev=.002, axis='z')
    for i in range(9):
        loft(ru, [(-.044 + i * .0115, ring(20, .0186, .0214, 0, 0, 3)), (-.040 + i * .0115, ring(20, .0186, .0214, 0, 0, 3))], b, bev=.001, axis='z')
    cyl(st, .0185, .012, (0, 0, -.067), bone=b, seg=24, bev=.003)
    cyl(oc, .0125, .010, (0, 0, -.078), bone=b, seg=20, bev=.002)
    # the lead: wound like a telephone's, then straight, away behind the arm
    P = []
    turns, per = 13, 12
    for i in range(turns * per + 1):
        t = i / (turns * per)
        a = t * turns * 2 * math.pi
        c = Vector((-.010 - .10 * t * t, -.03 * t - .15 * t * t, -.084 - .15 * t))
        P.append(tuple(c + Vector((math.cos(a) * .0092, math.sin(a) * .0092, 0))))
    tube(ru, [(0, 0, -.078), (.004, .002, -.081), *P, (-.13, -.24, -.245), (-.16, -.36, -.27)], .0027, b, 7, 0)
    # trigger, where the first finger rests
    tube(oc, [(0, .020, .064), (0, .031, .052), (0, .029, .036)], .0044, b, 10, 2)
    tube(st, [(0, .018, .070), (0, .040, .064), (0, .043, .040), (0, .034, .022), (0, .020, .020)], .0024, b, 8, 2)
    # body: a dark frame between two pale cheeks
    box(po, (.066, .054, .074), (0, .004, .112), bone=b, bev=.008)
    for s in (-1, 1):
        loft(wh, [(-.026, ring(18, .005, .030, s * .035, .112, 4)), (-.014, ring(18, .007, .038, s * .036, .112, 4)), (.022, ring(18, .007, .038, s * .036, .112, 4)), (.033, ring(18, .005, .029, s * .034, .112, 4))], b, bev=.002)
        for y, z in ((-.018, .086), (-.018, .138), (.024, .138), (.024, .086)):
            cyl(st, .0032, .006, (s * .0430, y, z), X, b, seg=10, bev=.0008)
        prism(fo, [(-.008, -.0075), (-.0035, -.012), (.0035, -.012), (.008, -.0075), (.008, -.0015), (0, .0135), (-.008, -.0015)], .0016, b, (s * .0436, .003, .110), (0, 0, math.pi / 2), .0004, 'y')
    # lens: three rings, a dark well, two glasses, one behind the other
    cyl(st, .0235, .010, (0, .035, .106), Y, b, seg=36, bev=.0015)
    cyl(po, .0215, .020, (0, .046, .106), Y, b, seg=36, bev=.0015, hollow=.0035)
    for i in range(28):
        a = i / 28 * 2 * math.pi
        box(po, (.0018, .010, .0020), (math.cos(a) * .0219, .048, .106 + math.sin(a) * .0219), (0, -a, 0), b, .0004)
    cyl(oc, .0220, .0022, (0, .0565, .106), Y, b, seg=36, bev=.0005, hollow=.0030)
    cyl(glass(), .0175, .002, (0, .050, .106), Y, b, seg=30, bev=0)
    cyl(mat('coat', (.045, .020, .075), .04, dirt=0, bump=0, var=0), .0118, .002, (0, .0515, .106), Y, b, seg=26, bev=0)
    # a small measuring eye beside it
    cyl(st, .0062, .008, (.021, .034, .135), Y, b, seg=16, bev=.001)
    cyl(glass(), .0044, .002, (.021, .0385, .135), Y, b, seg=14, bev=0)
    # what the one who holds it sees: a finder, a counter wheel, the socket of the lamp that says it is ready
    box(st, (.030, .010, .022), (.012, -.026, .126), bone=b, bev=.002)
    box(ru, (.026, .008, .018), (.012, -.031, .126), bone=b, bev=.003)
    box(glass(), (.0185, .002, .0115), (.012, -.0352, .126), bone=b, bev=0)
    cyl(st, .0128, .007, (-.018, -.025, .122), Y, b, seg=30, bev=.0012)
    cyl(oc, .0105, .0034, (-.018, -.0290, .122), Y, b, seg=30, bev=.0006)
    for i in range(18):
        a = i / 18 * 2 * math.pi
        box(st, (.0012, .006, .0022), (-.018 + math.cos(a) * .0130, -.025, .122 + math.sin(a) * .0130), (0, -a, 0), b, .0003)
    box(po, (.0014, .001, .0070), (-.018, -.0310, .1268), bone=b, bev=0)
    cyl(st, .0066, .006, (.012, -.0245, .098), Y, b, seg=20, bev=.001, hollow=.002)
    for i in range(4):
        box(st, (.018, .003, .0022), (-.018, -.0238, .090 + i * .0048), bone=b, bev=.0005)
    # two jars behind the dish that hold the charge, banded, wired
    for s in (-1, 1):
        cyl(po, .0125, .058, (s * .0155, -.034, .176), bone=b, seg=26, bev=.0035)
        cyl(oc, .0129, .005, (s * .0155, -.034, .190), bone=b, seg=26, bev=.0008)
        cyl(st, .0129, .003, (s * .0155, -.034, .160), bone=b, seg=26, bev=.0006)
        cyl(st, .0050, .006, (s * .0155, -.034, .208), bone=b, seg=14, bev=.001)
        tube(ru, [(s * .0155, -.034, .210), (s * .015, -.030, .222), (s * .010, -.016, .226), (s * .007, -.004, .219)], .0021, b, 8, 2)
    box(st, (.056, .006, .012), (0, -.0235, .172), bone=b, bev=.002)
    # the yoke the dish hangs in
    for s in (-1, 1):
        prism(st, [(-.010, .140), (.012, .140), (.010, .205), (.004, .222), (-.004, .222), (-.009, .205)], .0045, b, (s * .0350, 0, 0), bev=.001)
        cyl(oc, .0085, .008, (s * .0405, .001, .212), X, b, seg=20, bev=.0015)
        cyl(st, .0036, .011, (s * .0420, .001, .212), X, b, seg=10, bev=.0008)
    # the dish: pale outside with fins at its neck, a mirror within, the tube coiled at its heart
    Z = .212
    prof = [(-.022, .017), (-.012, .024), (.004, .036), (.020, .047), (.036, .0555), (.041, .0575)]
    loft(wh, [(y, ring(44, r, None, 0, Z)) for y, r in prof] + [(.041, ring(44, .0535, None, 0, Z)), (.036, ring(44, .0520, None, 0, Z))], b, bev=.001, cap=False)
    loft(mirror_steel(), [(y, ring(44, r, None, 0, Z)) for y, r in ((.038, .0530), (.024, .0465), (.010, .0370), (-.002, .0260), (-.010, .0140), (-.012, .001))], b, cap=False)
    cyl(st, .0585, .0040, (0, .0395, Z), Y, b, seg=44, bev=.0010, hollow=.0045)
    for i in range(5):
        cyl(st, .0255 - i * .0012, .0022, (0, -.0125 - i * .0045, Z), Y, b, seg=32, bev=.0006)
    cyl(po, .0165, .010, (0, -.034, Z), Y, b, seg=24, bev=.002)
    helix = [(math.cos(i / 9 * 2 * math.pi) * .0135, -.002 + i * .00036, Z + math.sin(i / 9 * 2 * math.pi) * .0135) for i in range(34)]
    tube(frosted(), helix, .0032, b, 8, 1)
    for k in range(3):
        a = k * 2.0944 + .5
        tube(st, [(math.cos(a) * .0535, .0395, Z + math.sin(a) * .0535), (math.cos(a) * .028, .043, Z + math.sin(a) * .028), (0, .0440, Z)], .0011, b, 6, 1)
    cyl(st, .0052, .003, (0, .0440, Z), Y, b, seg=18, bev=.0008)
    # it has been dropped: tape round the handle's neck, a tag on a string
    loft(strap(), [(.070, ring(20, .0198, .0222, 0, 0, 3)), (.080, ring(20, .0202, .0226, 0, 0, 3))], b, bev=.001, axis='z')
    tube(strap(), [(-.030, -.024, .082), (-.036, -.034, .066), (-.040, -.040, .050)], .0010, b, 6, 1)
    box(wh, (.020, .0014, .030), (-.041, -.041, .034), (.10, .12, .25), b, .0008)
    box(fo, (.010, .0008, .004), (-.0413, -.0420, .040), (.10, .12, .25), b, 0)


def fist():
    hand('J', [(.020, .024, 0), (.042, .011, .002), (.042, -.016, .004)], (-.052, -.075, 0), (-.036, -.028, 0), ((-.026, .022, .036), (0, 0, -1)), [(-.032, -.030, .026), (-.014, -.040, .050), (.008, -.028, .062)], 1, .0225)
    box(paint(), (.010, .052, .058), (-.062, -.012, 0), (0, 0, .35), 1, bev=.004)
    forearm((-.056, -.083, 0), (-.135, -.400, -.050), 1, 1.6)


if __name__ == '__main__':
    reset()
    recorder()
    fist()
    if PREVIEW:
        d = ARGS[ARGS.index('preview') + 1]
        shot(d + '/rc0.png', (0, 0, .09), .9, 208, 16, (520, 620), 32, 50)
        shot(d + '/rc1.png', (0, 0, .09), .9, 40, 12, (520, 620), 32, 50)
        print('FACES', sum(len(o.data.polygons) for o in PARTS))
    else:
        ob = join_all()
        bake(ob, 'recorder', 1024, spp=(6, 20))
        write(ob, 'recorder', (.24,))
