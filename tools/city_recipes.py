"""What bake-city.py does to each building. Rectangles are fractions of the texture, x then y from the top left.

side: which face of the download is its street front (0 is -Y, then anticlockwise); height: real height in metres
win: [x0, y0, x1, y1, rule] where glass may be, and the colour test that finds it (R G B, L luminance, S saturation; 0 to 1)
tile: the picture repeats across the wall; fh / y0: storey height and height of the first floor, for the rooms behind the glass
"""
SLATE = '(B > R + .025) & (L < .34)'
T = dict(tile=1)


def one(**k): return {'Image_0': k}


RECIPES = {
    # ---- New York: real buildings, photographed stone and brick ----
    'whitehall': dict(src='d0db0e12', side=0, depth=16, near=7000, far=1500, fh=4.0, y0=6.6, sink=2.2,
        tex={'Image_0': T, 'Image_3': T, 'Image_4': T,
             'Image_1': dict(gain=.86, win=[(0, .13, 1, 1, '(R - B < .10) & (S < .2)')]),
             'Image_2': dict(gain=.72, win=[(0, .32, 1, 1, '(B > R + .02) & (L < .62)'), (0, .09, 1, .23, 'B > R + .08')], fill=[((.0, .0, 1, .03), (.09, .1, .12))])}),
    'parkrow': dict(src='3d018adf', side=0, depth=16, near=7500, far=1600, fh=4.1, y0=9,
        tex={'Image_0': dict(tile=1, gain=.8), 'Image_4': T, 'Image_6': T, 'Image_7': T, 'Image_8': T,
             'Image_1': dict(patch=[((.04, .08, .165, .225), (.385, .08))], win=[(.03, .05, .93, .42, 'S < .2'), *[(a, .71, b, .87, '1') for a, b in ((.035, .135), (.19, .29), (.35, .455), (.51, .70), (.78, .97))], (0, .52, 1, .61, '(L > .5) & (S < .07)')]),
             'Image_2': T, 'Image_10': dict(gain=.85, win=[(a, y, b, y + .30, '1') for y in (.03, .5) for a, b in ((.30, .46), (.72, .88), (0, .06))]),
             'Image_3': dict(win=[(0, .11, .24, .53, '1'), (.40, .11, .63, .53, '1')]),
             'Image_5': dict(win=[(0, 0, 1, .8, '(B > R + .05) | ((S < .1) & (L > .6))'), dict(join=1)]),
             'Image_9': dict(win=[(.2, .1, .75, .5, '(B > R + .03) & (L < .72)')])}),
    'agency': dict(src='28c14e8b', side=0, depth=14, near=5000, far=1000, fh=3.9, y0=5.5, sink=3.2, tex={'Image_0': dict(tile=1, gain=.82), 'Image_2': T, 'Image_1': dict(win=[(0, .34, .62, 1, 'L < .2'), (.48, .74, .83, 1, 'L < .2')])}),
    'sodaworks': dict(src='9a9eedff', side=0, depth=14, near=3600, far=900, fh=4.6, y0=5.2, sink=.5, cut=[(-99, 99, -99, 99, 17, 99)],
        tex={'Image_0': T, 'Image_1': T, 'Image_2': dict(tile=1, gain=.6), 'Image_4': T, 'Image_5': T, 'Image_6': T,
             'Image_3': dict(win=[(.2, 0, 1, .2, 'G > R - .02'), (.72, .2, .84, .46, 'G > R - .02'), (.72, .72, 1, 1, '(R - B < .42) & (L > .45)'), (0, .56, .7, .72, '(S < .12) & (L < .35)')])}),
    'north115': dict(src='83587cdd', side=1, height=15, fh=4.2, y0=5, tex=one(gain=.92, win=[(0, 0, .2, 1, SLATE), (.49, 0, .8, 1, SLATE), (0, 0, .2, 1, '(L > .75) & (S < .1)')])),
    'produce': dict(src='a934787b', side=0, height=16, fh=3.6, y0=4, tex=one(win=[(0, 0, 1, 1, '(B > R + .02) & (L > .5)')])),
    'grocer': dict(src='92202f6c', side=0, height=11, fh=4.2, y0=4.6, tex=one(gain=1.1, win=[(0, 0, .3, .6, SLATE), (.62, 0, .72, .6, SLATE)])),
    'oldshop': dict(src='3170993b', side=1, fh=4, y0=4.5, tex=one(gain=1.1, fill=[((.395, .74, .49, .825), (.05, .05, .07))], win=[(0, .5, .34, .85, 'L < .2'), (.35, .5, .55, .95, 'L < .2'), (.575, .635, .965, .965, '1'), dict(big=.3)])),
    'flourex': dict(src='b4458d60', side=0, height=47, depth=14, fh=4.2, y0=5, tex=one(gain=.76, win=[(0, 0, 1, 1, SLATE)], fill=[((.43, .58, .87, .645), (.12, .13, .15)), ((.06, .205, .4, .25), (.12, .13, .15)), ((.4, .545, .72, .585), (.12, .13, .15))])),
    'furtex': dict(src='b779cf93', side=0, height=35, depth=14, fh=4.2, y0=6, tex=one(win=[(0, 0, 1, 1, '(L > .8) & (S < .15)')])),
    'medical': dict(src='9f4938b0', side=0, height=22, depth=14, fh=3.5, y0=4, tex=one(size=(1024, 256), gain=1.25, win=[(0, 0, 1, 1, '(B > R + .045) & (L < .36)')])),
    'feedmill': dict(src='4e033f90', side=1, depth=19, fh=4.6, y0=4.8, tex=one(gain=.95, win=[(0, .8, .46, 1, 'S < .2', 8, 3), (.85, .34, .97, .54, 'S < .2', 1, 1)])),
    # towers that stand behind the street
    't_condo': dict(src='9359c415', side=0, height=148, depth=60, reach=40, back=1, front=0, far=900, fh=3.3, y0=14, tower=1, tex=one(win=[(0, 0, .42, .24, 'L < .32'), (0, .25, .56, 1, '(S < .09)')])),
    't_slab': dict(src='14e3d574', side=0, height=147, depth=60, reach=40, back=1, front=0, far=900, fh=3.2, y0=14, tower=1, tex=one(win=[(0, .33, .5, 1, 'L < .33')])),
    't_lasalle': dict(src='80fbdb28', side=0, height=122, depth=60, reach=40, back=1, front=0, far=900, fh=3.9, y0=12, tower=1, tex=one(gain=1.1, win=[(.3, 0, .9, 1, SLATE, 24, 6)])),
    't_csd': dict(src='21c9b57e', side=0, depth=60, reach=40, back=1, front=0, near=2600, far=800, fh=4.1, y0=10, sink=6, tower=1, drop=['Material.002'], tex={'Image_0': T, 'Image_1': T, 'Image_2': T, 'Image_3': dict(win=[(.43, .03, 1, 1, 'L < .22', 30, 40)])}),
}


PARIS_GLASS = {'glass': dict(flat=(.12, .14, .16), glass=1)}
STREET = {
    # ---- Miami, Rio, Dubai: balconies, bands of glass and pale render ----
    'bands': dict(src='168f378f', side=0, height=23, depth=14, fh=3.3, y0=4.6, tex=one(size=(512, 512), gain=1.15, win=[(0, .76, .64, .87, 'G > R + .03', 10, 1), (0, .875, .64, 1, 'G > R + .03', 11, 1), (.07, .5, .33, .75, 'L < .28')])),
    'terraces': dict(src='2aaa4c5f', side=0, height=26, depth=14, fh=3.3, y0=4.4, tex=one(size=(512, 512), gain=1.12, win=[(0, .16, .7, .4, '(B > R + .05)'), (.05, .8, .9, 1, 'B > R + .04')])),
    'longblock': dict(src='9e891744', side=0, height=37, depth=14, crop=(-14, 22), fh=3.5, y0=5, tex=one(size=(1024, 512), gain=1.15, win=[*[(.385, .258 + .131 * k, .53, .314 + .131 * k, 'L < .74') for k in range(6)], (.53, .3, 1, .46, '1', 8, 1)])),
    'townhall': dict(src='305a61a8', side=0, height=11.5, depth=12, fh=3.6, y0=.5, tex=one(sat=.06, gain=1.4, paint=1, win=[(a, y, b, v, '1') for a, y, b, v in ((.02, .64, .22, .80), (.02, .83, .22, .99), (.25, .63, .43, .87), (.46, .62, .64, .85), (.46, .89, .64, .98), (.67, .65, .85, .80))], fill=[((.24, .13, .44, .26), (.3, .5, .7)), ((.2, .32, .31, .48), (.28, .44, .62))])),
    'gallery': dict(src='0d928b4f', side=0, depth=14, fh=3.1, y0=3.3, tex={'Image_2': dict(gain=1.25, win=[(0, .27, 1, .54, 'S < .12', 8, 3)])}, mat={'Material.001': dict(flat=(.78, .78, .78))}),
    # ---- offices and blocks: Tokyo, Hong Kong, Sydney ----
    'fins': dict(src='1f341f82', side=0, height=35, depth=14, fh=3.6, y0=5, tex=one(size=(512, 1024), gain=1.2, win=[(0, .3, .43, 1, '(B > R + .012) & (L < .5)', 6, 18), (.66, .18, 1, .3, 'B > R + .03')])),
    'grid': dict(src='be7583ca', side=0, height=24, depth=14, fh=3.7, y0=5.5, tex=one(size=(512, 1024), gain=1.25, win=[(0, .43, .5, 1, 'B > R + .035'), (.5, .75, 1, 1, '1', 4, 1)])),
    'plaza': dict(src='4d2c3f34', side=0, height=49, depth=14, fh=3.6, y0=5.5, tex=one(size=(512, 1024), gain=1.15, win=[(0, .12, .46, 1, '(G > R + .015) & (L > .28)', 8, 34), (.5, .42, 1, .5, '1', 2, 1), (.5, .555, 1, .66, '1', 3, 1)])),
    'asiablock': dict(src='694adf50', side=0, depth=13, near=3000, fh=3.3, y0=4, tex=one(gain=.9, win=[(.68, 0, .9, .67, '(L < .55) & (S < .2)', 8, 10)]), dropuv=[('standardSurface1', (.87, 0, 1, .21)), ('standardSurface1', (.92, .59, 1, .76))]),
    'panelblock': dict(src='05229ac1', side=1, height=22, depth=12, near=3600, far=900, fh=2.8, y0=1, tex=one(gain=.95, win=[(0, 0, .9, .48, 'L < .38'), (0, .5, .25, .96, 'L < .38')])),
    'balconies': dict(src='dd400ed6', side=0, depth=11.5, near=8000, far=1600, fh=2.7, y0=2.6, drop=['m_roof_details'], tex={'Image_0': {}, 'Image_3': dict(win=[(0, 0, .5, .46, '(L < .25) & (L > .06)'), (.5, 0, 1, 1, 'L < .28'), (.24, .3, .6, .7, 'L < .28')]), 'Image_6': dict(size=(512, 512)), 'Image_9': dict(size=(512, 512))}),
    # ---- Paris ----
    'bordeaux1': dict(src='cde0ef76', side=0, depth=11, near=3200, far=800, fh=3.9, y0=5, tex=one(gain=1.35, fill=[((.91, .015, .97, .085), (.05, .05, .06))], win=[(0, 0, 1, .66, '(M > .6) & (Q < .4)')])),
    'bordeaux2': dict(src='d390f8d7', side=1, depth=11, far=800, fh=3.9, y0=5, tex=one(gain=1.35, fill=[((.91, .015, .97, .085), (.05, .05, .06))], win=[(0, 0, 1, .66, '(M > .6) & (Q < .4)')])),
    'angers': dict(src='bbed1d3f', side=0, depth=12, fh=3.6, y0=4, tex=one(size=(512, 1024), gain=1.5, fill=[((0, .715, 1, .752), (.36, .35, .33))], win=[(0, 0, 1, 1, '(M > .6) & (Q < .4)')])),
    'maison': dict(src='b79775c5', side=0, depth=12, fh=3.6, y0=1.2, tex=one(gain=1.25, win=[(0, 0, .52, .68, '(M > .6) & (Q < .4)')])),
    'oculus': dict(src='9c028403', side=0, height=20, depth=8, near=3600, far=900, fh=4, y0=4.6, mat=PARIS_GLASS, tex={'Image_%d' % k: dict(size=(512, 512)) for k in range(4)}),
    'brno1': dict(src='4be117df', side=0, depth=5, near=6500, far=1400, fh=3.4, y0=4.2, planar=0, weld=.003, front=0, sink=.3, tex=one(fill=[((.36, .32, .51, .46), (.6, .59, .58))], win=[(0, 0, 1, 1, 'B > R + .12'), dict(small=.0004)]), mat={'glass': dict(flat=(.32, .36, .42), glass=1)}),
    'brno2': dict(src='4e20a4da', side=0, depth=5, near=6500, far=1400, fh=4.4, y0=1.4, planar=0, weld=.003, front=0, sink=.3, tex={}, mat={'glass': dict(flat=(.34, .38, .44), glass=1)}),
    'prefect': dict(src='63146921', side=0, height=31, depth=14, crop=(-20, 20), near=4500, far=1100, fh=4.6, y0=1.5, tex=one(gain=1.35, win=[(0, .5, .72, 1, '(S < .07) & (L < .42)')])),
    'creamhouse': dict(src='05e828ca', side=0, depth=5, near=3000, far=800, fh=3.1, y0=.8, tex=one(win=[(.58, .08, .96, .52, '(L < .68)'), (.08, .02, .5, .68, 'S < .14')])),
    # ---- London ----
    'nivelles8': dict(src='c833292d', side=0, depth=9, fh=3.4, y0=1, tex=one(size=(1024, 512), gain=1.5, win=[(0, 0, 1, 1, '(M > .6) & (Q < .4)')])),
    'nivelles2': dict(src='65523e6f', side=0, depth=9, fh=3.6, y0=.8, tex=one(size=(512, 1024), gain=1.35, win=[(0, 0, 1, .35, '(M > .6) & (Q < .4)'), (0, .03, .45, .28, '(L > .55) & (S < .1)'), (.6, .03, 1, .28, '(L > .55) & (S < .1)')])),
    'nivelles1': dict(src='592cc589', side=0, depth=9, fh=4, y0=1.6, tex=one(size=(512, 1024), gain=1.35, win=[(0, .05, 1, .36, 'L < .2')])),
    'nivelles9': dict(src='9a6bbcb6', side=0, depth=9, far=700, fh=3.6, y0=.9, tex=one(size=(1024, 512), gain=1.5, win=[(0, 0, 1, 1, '(M > .6) & (Q < .4)')])),
    'nivelles10': dict(src='bfc66126', side=0, depth=9, fh=3.5, y0=.8, tex=one(gain=1.6, win=[(0, 0, 1, 1, '(M > .6) & (Q < .4)')])),
    'guingamp': dict(src='8bf9f75a', side=0, depth=7, fh=3.3, y0=4, tex=one(gain=1.5, fill=[((.02, .195, .5, .25), (.2, .21, .22)), ((.155, .05, .335, .145), (.07, .07, .08)), ((.345, .05, .45, .145), (.07, .07, .08))], win=[(0, 0, 1, 1, '(M > .6) & (Q < .4)')])),
    'washington': dict(src='1c16cac2', side=0, height=17, depth=12, crop=(-15, 15), near=3600, fh=4.4, y0=5.2, tex=one(size=(1024, 256), gain=1.35, win=[(.38, 0, .7, 1, '(B > R + .03) & (L < .45)')])),
    'richmond': dict(src='a4ca7a73', side=0, height=13, depth=12, fix=1, near=3600, fh=3.6, y0=1.2, tex=one(size=(1024, 256), gain=1.3, win=[(.4, 0, 1, 1, '(B > R + .03) & (L < .45)')])),
    'georgian': dict(src='c6ccc9af', side=0, height=11, depth=12, fh=5, y0=.8, tex=one(gain=.9, fill=[((.31, .82, .40, .87), (.45, .16, .12))], win=[(.24, .1, .41, .44, '1'), (.44, .68, .55, .88, '1'), (.84, .65, .97, .95, 'L < .4')])),
    'wentworth': dict(src='4bb0f12d', side=0, height=29, depth=16, fh=3.3, y0=4, tex=one(size=(1024, 256), gain=1.4, win=[(0, 0, 1, 1, '(M > .6) & (Q < .4)'), (.5, 0, 1, 1, 'B > R + .12', 1, 1)])),
    # ---- towers ----
    't_tan': dict(src='f8c0a550', side=0, height=161, depth=60, reach=40, back=1, front=0, far=900, fh=3.3, y0=12, tower=1, tex=one(gain=1.1, win=[(.02, 0, .36, .64, '(G > R) & (L < .45)'), (.36, 0, .6, .12, '1', 10, 2)])),
    't_miami': dict(src='b3e16399', side=0, height=162, depth=60, reach=40, back=1, front=0, near=5500, far=900, fh=3.3, y0=14, tower=1, tex=one(gain=1.12, win=[(0, .33, .56, 1, 'G > R + .06')])),
    't_vizcaya': dict(src='2f326604', side=0, height=152, depth=70, reach=50, back=1, front=0, near=6000, far=1000, fh=3.3, y0=16, tower=1, tex=one(gain=1.12, win=[(.02, .33, .3, 1, '(G > R + .03) & (L < .5)'), (.31, .34, .7, 1, '1', 12, 22)])),
    't_pivotal': dict(src='369fb155', side=0, height=123, depth=60, reach=40, back=1, front=0, near=5000, far=900, fh=3.2, y0=12, tower=1, tex=one(size=(1024, 256), win=[(.12, 0, .3, 1, 'B > R + .05', 8, 10), (.33, 0, .5, 1, 'B > R + .05', 6, 8)])),
}
RECIPES.update(STREET)


# ---- Poly Haven's facade kits (CC0), laid up bay by bay. Cells are 3 m wide and 3 m high.
APT, FAC, ESC = 'modular_urban_apartments_facade', 'modular_factory_facade', 'modular_fire_escape'
LIB = {APT: 'a', FAC: 'f', ESC: 'e'}
GLASS = {'mat': {APT + '_glass': dict(flat=(.10, .12, .14), glass=1), FAC + '_windows_glass': dict(flat=(.10, .12, .13), glass=1), 'steel_bar': dict(flat=(.17, .18, .19)), 'far_frame': dict(flat=(.16, .17, .18))}}
APT_TEX = {APT + '_plaster': dict(tile=1, sat=.12, gain=1.45, paint=1), APT + '_trim_01': dict(tile=1, sat=.3, gain=1.2, paint=2), APT + '_trim_02': dict(tile=1), APT + '_objects': dict()}


def lay_opening(faces, mat, x, z, hole, depth, arch=0.0, h=3.0, when=0):
    """a 3 m wall panel with a real opening in it: four pieces of wall and the reveals, the head arched if asked"""
    a, b, c, d = hole; X = [x, x + a, x + b, x + 3]; top = z + d; spring = top - arch; n = 6 if arch else 1
    head = [(x + a + (b - a) * i / n, spring + arch * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)] if arch else [(x + a, top), (x + b, top)]
    q = lambda x0, z0, x1, z1: [(x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1)]
    P = [q(X[0], z, X[1], z + h), q(X[2], z, X[3], z + h)]
    if c > .02: P.append(q(X[1], z, X[2], z + c))
    for (x0, z0), (x1, z1) in zip(head, head[1:]):
        P.append([(x0, 0, z0), (x1, 0, z1), (x1, 0, z + h), (x0, 0, z + h)]); P.append([(x0, 0, z0), (x0, depth, z0), (x1, depth, z1), (x1, 0, z1)])
    P += [[(X[1], 0, z + c), (X[1], depth, z + c), (X[1], depth, spring), (X[1], 0, spring)], [(X[2], depth, z + c), (X[2], 0, z + c), (X[2], 0, spring), (X[2], depth, spring)], [(X[1], depth, z + c), (X[1], 0, z + c), (X[2], 0, z + c), (X[2], depth, z + c)]]
    faces(P, mat, when=when); return head


def apartments(rows, stoop=.55, fire=None, depth=13):
    """rows: bottom to top, each a string of cells: D double door, d door, W big window, w window, 2 pair, o offset, - blank"""
    cell = {'D': 'door_centered_large_01', 'd': 'door_centered_small_01', 's': 'door_centered_small_02', 'W': 'window_centered_large_0%d', 'w': 'window_centered_small_0%d', '2': 'window_centered_double_0%d', 'o': 'window_offset_small_0%d', '-': None}

    def build(put, slab, faces, opening):
        n = len(rows[0]); w = n * 3; z = stoop - .5; top = len(rows) - 1; g = 0
        for i in range(n):
            x = i * 3 - w / 2; c = rows[0][i]; mod = cell[c]
            put('a', 'dado_' + mod if c in 'Dd' else 'dado_standard_standard_01', x, z)
            if stoop > .6 and c not in 'Dd': put('a', 'base_standard_01', x, z - .75)
        z += .5
        for j, row in enumerate(rows):
            for i, c in enumerate(row):
                x = i * 3 - w / 2; g += 1; mod = cell[c]
                if not mod: put('a', 'wall_standard_standard_01', x, z); continue
                if '%d' in mod: mod = mod % (1 if j < top else 3) if (c != 'o') else mod % (1 if j < top else 5)
                put('a', 'wall_' + mod, x, z, ref='wall_' + mod, when=1); put('a', mod, x, z, ref='wall_' + mod, group=g, when=1)
                hole = opening('a', mod); halves = [hole] if c != '2' else [(hole[0], hole[0] + 1.05, *hole[2:]), (hole[1] - 1.05, hole[1], *hole[2:])]
                faces([[(x, 0, z), (x + 3, 0, z), (x + 3, 0, z + 3), (x, 0, z + 3)]], 'plaster', when=2)  # from far off: wall, painted frame, pane
                for a, b, c0, d0 in halves:
                    faces([[(x + a, -.06, z + c0), (x + b, -.06, z + c0), (x + b, -.06, z + d0), (x + a, -.06, z + d0)]], 'far_frame', when=2)
                    if c not in 'Dds': faces([[(x + a + .2, -.08, z + c0 + .35 * (j < top)), (x + b - .2, -.08, z + c0 + .35 * (j < top)), (x + b - .2, -.08, z + d0 - .22), (x + a + .2, -.08, z + d0 - .22)]], '_glass', group=g, when=2)
                if j == 0 and c in 'Dd':
                    m = {'D': 2.3, 'd': 1.7}[c]; k = max(1, round(stoop / .18))
                    for q in range(k): slab(x + 1.5 - m / 2, -.3 - .28 * (k - q), 0 if q == 0 else stoop * q / k, x + 1.5 + m / 2, .05, stoop * (q + 1) / k - .02, 'trim_01')
            z += 3
            if j in (0, top - 1) and j < top or j == top:
                for i in range(n): put('a', 'cornice_standard_standard_01', i * 3 - w / 2, z)
                z += .2
        for i in range(n): put('a', 'crown_standard_standard_01', i * 3 - w / 2, z - .1)
        slab(-w / 2 + .03, .3, 0, w / 2 - .03, depth, z + .3, 'trim_02')  # dark behind the panes; the party walls are rendered
        for side in (-1, 1): slab(side * w / 2 - .02, -.02, 0, side * w / 2 + .02, depth, z + .35, 'plaster')
        return w
    return build


def factory(rows, fire=None, depth=14, sink=.4):
    """G garage (two cells), R roller pair (three cells), D double door, d door; W wide, A arched wide, M medium, m arched medium, 2 pair, t tall wide, n tall narrow, S shop glazing, - blank"""
    cell = {'D': ('door_centered_large_01', 1), 'd': ('door_centered_small_01', 1), 'G': ('door_garage_centered_01', 2), 'R': ('door_garage_double_01', 3),
            'W': ('window_centered_large_01', 1), 'A': ('window_centered_large_02', 1), 'M': ('window_centered_medium_01', 1), 'm': ('window_centered_medium_02', 1), '2': ('window_centered_double_01', 1), 'S': ('window_tall_large_02', 1),
            't': ('window_tall_large_0%d', 1), 'n': ('window_tall_small_0%d', 1), '-': (None, 1)}

    def build(put, slab, faces, opening):
        w = sum(cell[c][1] for c in rows[0]) * 3; z = -sink; g = 0; n = w // 3; x = -w / 2
        for c in rows[0]:
            mod, k = cell[c]; d = {'D': 'dado_door_centered_large_01', 'd': 'dado_door_centered_small_01', 'G': 'dado_garage_centered_01', 'R': 'dado_garage_double_01'}.get(c, 'dado_standard_standard_01'); put('f', d, x, z); x += k * 3
        z += .55
        for j, row in enumerate(rows):
            x = -w / 2
            for i, c in enumerate(row):
                mod, k = cell[c]; g += 1
                if not mod: put('f', 'wall_standard_standard_01', x, z)
                elif c in 'DdGR': put('f', 'wall_' + mod, x, z, ref='wall_' + mod); put('f', mod, x, z, ref='wall_' + mod, group=g)
                else:
                    same = lambda k: 0 <= k < len(rows) and len(rows[k]) == len(row) and rows[k][i] == c; below = same(j - 1); above = same(j + 1); arch = 0
                    if '%d' in mod: mod = mod % (2 if below and above else 4 if below else 1); arch = .42 if below and not above else 0
                    if c in 'Am': arch = .34 if c == 'A' else .24
                    hole = list(opening('f', mod)); hole[0] += .05; hole[1] -= .05
                    if c in 'tn':
                        if not below: hole[2] += .12
                        if above: hole[3] = 3.0
                    holes = [hole] if c != '2' else [[hole[0], hole[0] + .85, *hole[2:]], [hole[1] - .85, *hole[1:]]]
                    if c == '2':  # two slots: lay the panel as two halves
                        a, b = holes; mid = 1.5
                        P = lambda x0, z0, x1, z1: [(x + x0, 0, z + z0), (x + x1, 0, z + z0), (x + x1, 0, z + z1), (x + x0, 0, z + z1)]
                        faces([P(0, 0, a[0], 3), P(a[1], 0, b[0], 3), P(b[1], 0, 3, 3), *[P(h[0], 0, h[1], h[2]) for h in holes], *[P(h[0], h[3], h[1], 3) for h in holes]], 'brick')
                        for h in holes:
                            X0, X1, Z0, Z1 = x + h[0], x + h[1], z + h[2], z + h[3]
                            faces([[(X0, 0, Z0), (X0, .17, Z0), (X0, .17, Z1), (X0, 0, Z1)], [(X1, .17, Z0), (X1, 0, Z0), (X1, 0, Z1), (X1, .17, Z1)], [(X0, .17, Z0), (X0, 0, Z0), (X1, 0, Z0), (X1, .17, Z0)], [(X0, 0, Z1), (X0, .17, Z1), (X1, .17, Z1), (X1, 0, Z1)]], 'brick')
                    else: lay_opening(faces, 'brick', x, z, hole, .17, arch)
                    for a, b, c0, d0 in holes:
                        X0, X1, Z0, Z1 = x + a, x + b, z + c0, z + d0; y = .15
                        faces([[(X0, .17, Z0), (X1, .17, Z0), (X1, .17, Z1), (X0, .17, Z1)]], '_windows_glass', group=g)
                        cols = max(2, round((b - a) / .3)); lines = max(2, round((d0 - c0) / .36)); t = .018; bars = []
                        for q in range(cols + 1): u = X0 + (X1 - X0) * q / cols; e = t * (2 if q in (0, cols) else 1); bars.append([(u - e, y, Z0), (u + e, y, Z0), (u + e, y, Z1), (u - e, y, Z1)])
                        for q in range(lines + 1): v = Z0 + (Z1 - Z0) * q / lines; e = t * (2 if q in (0, lines) else 1); bars.append([(X0, y - .005, v - e), (X1, y - .005, v - e), (X1, y - .005, v + e), (X0, y - .005, v + e)])
                        faces(bars, 'steel_bar', when=1)
                        if not (c in 'tn' and below): slab(X0 - .08, -.07, Z0 - .12, X1 + .08, .05, Z0, '_trim_01')
                        if not arch and not (c in 'tn' and above): slab(X0 - .12, -.03, Z1, X1 + .12, .03, Z1 + .2, '_trim_01')
                x += k * 3
            z += 3
            if j == 0 or j == len(rows) - 1:
                for i in range(n): put('f', 'cornice0%d_standard_standard_01' % (1 if j else 2), i * 3 - w / 2, z)
                z += .15
        faces([[(-w / 2, 0, z), (w / 2, 0, z), (w / 2, 0, z + .9), (-w / 2, 0, z + .9)]], 'brick')
        for i in range(n): put('f', 'crown_standard_standard_01', i * 3 - w / 2, z + .9)
        if fire is not None:
            lev = [-sink + .55 + .15 + 3 * (j + 1) for j in range(len(rows) - 1)]; s = .75
            for q, zz in enumerate(lev):
                put('e', 'modular_fire_escape_platform_middle', fire, zz - .5, y=-.78, sz=s); put('e', 'modular_fire_escape_railing_middle', fire, zz + .06, y=-.78, sz=s, when=1)
                if q + 1 < len(lev): put('e', 'modular_fire_escape_stairs', fire + 1, zz + .04, y=-.78, sz=s, when=1)
        slab(-w / 2 + .03, .5, 0, w / 2 - .03, depth, z + 1, '_trim_01')
        for side in (-1, 1): slab(side * w / 2 - .02, -.02, 0, side * w / 2 + .02, depth, z + 1.15, 'brick')
        return w
    return build


def deco(floors=3, bays=5, tower=1, depth=13, bands=3):
    """a beach-front hotel in the South Beach manner: rounded-off shade ledges over ribbon windows, a stepped centre with fins, glazed lobby"""
    def build(put, slab, faces, opening):
        w = bays * 3; z = .45; g = 0; base = 3.5; q = lambda x0, z0, x1, z1, y=0: [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]

        def glaze(X0, X1, Z0, Z1, y, cols, lines, g):
            faces([q(X0, Z0, X1, Z1, y)], '_windows_glass', group=g); t = .022; bars = []
            for k in range(cols + 1): u = X0 + (X1 - X0) * k / cols; bars.append(q(u - t, Z0, u + t, Z1, y - .03))
            for k in range(lines + 1): v = Z0 + (Z1 - Z0) * k / lines; bars.append(q(X0, v - t, X1, v + t, y - .035))
            faces(bars, 'white_bar', when=1)
        mid = bays // 2
        slab(-w / 2, -.25, 0, w / 2, .1, z, 'plaster')
        for k in range(3): slab(-1.6, -.45 - .3 * (3 - k), 0, 1.6, -.2, z * (k + 1) / 3.2, 'plaster')
        for i in range(bays):  # lobby
            x = i * 3 - w / 2; g += 1; lay_opening(faces, 'plaster', x, z, (.25, 2.75, .05 if i == mid else .45, 2.7), .3, h=base - .2); glaze(x + .25, x + 2.75, z + (.05 if i == mid else .45), z + 2.7, .3, 3, 1, g)
        slab(-w / 2 - .1, -1.5, base - .05, w / 2 + .1, .1, base + .2, 'plaster')  # porch roof
        for i in range(bays + 1):
            if i not in (mid, mid + 1): x = min(max(i * 3 - w / 2, -w / 2 + .2), w / 2 - .2); slab(x - .1, -1.4, 0, x + .1, -1.2, base, 'plaster')
        z = base + .25
        for f in range(floors):
            for i in range(bays):
                x = i * 3 - w / 2; g += 1
                if i == mid and tower:
                    lay_opening(faces, 'plaster', x, z, (.8, 2.2, .5, 2.7), .22, h=3.1); glaze(x + .8, x + 2.2, z + .5, z + 2.7, .22, 2, 4, g); continue
                hole = (.0 if i in (0,) else .35, 3.0 if i == bays - 1 else 2.65, .8, 2.35)  # windows turn the corners
                hole = (max(hole[0], .001), min(hole[1], 2.999), *hole[2:]); lay_opening(faces, 'plaster', x, z, hole, .2, h=3.1); glaze(x + hole[0], x + hole[1], z + .8, z + 2.35, .2, 4, 3, g)
            for a, b in ((-w / 2 - .25, mid * 3 - w / 2 - .05), (mid * 3 + 3 - w / 2 + .05, w / 2 + .25)) if tower else ((-w / 2 - .25, w / 2 + .25),): slab(a, -.62, z + 2.5, b, .15, z + 2.66, 'trim_eye')
            z += 3.1
        faces([q(-w / 2, z, w / 2, z + 1.0)], 'plaster')
        for k in range(bands): slab(-w / 2 - .02, -.06, z + .2 + k * .24, w / 2 + .02, .05, z + .3 + k * .24, 'trim_eye')
        c = mid * 3 + 1.5 - w / 2
        if tower:
            slab(c - 1.45, -.18, z - .1, c + 1.45, .5, z + 2.2, 'plaster'); slab(c - .95, -.26, z - .1, c + .95, .5, z + 3.2, 'plaster')
            for dx in (-.55, 0, .55): slab(c + dx - .11, -.62, base + .4, c + dx + .11, .2, z + (4.1 if dx == 0 else 3.5), 'trim_eye')
        slab(-w / 2 + .03, .6, 0, w / 2 - .03, depth, z + .6, 'plaster')
        for side in (-1, 1): slab(side * w / 2 - .02, -.02, 0, side * w / 2 + .02, depth, z + 1, 'plaster')
        return w
    return build


CAP = {'window_': 300, 'door_garage': 120, 'door_': 260, 'crown_': 300, 'cornice': 24, 'stairs': 420, 'platform': 150, 'railing': 300}


def apt(rows, **k): return dict(share='pix_apartments', lib={APT: 'a'}, build=apartments(rows, **k), cap=CAP, far=900, fh=3, y0=k.get('stoop', .55) + 3.1, mat=GLASS['mat'], tex=APT_TEX)


def fac(rows, **k):
    return dict(share='pix_factory', lib={FAC: 'f', ESC: 'e'} if k.get('fire') is not None else {FAC: 'f'}, build=factory(rows, **k), cap=CAP, far=900, fh=3, y0=3.2, mat={**GLASS['mat'], 'modular_fire_escape_01': dict(flat=(.13, .13, .14)), 'modular_fire_escape_01.001': dict(flat=(.13, .13, .14)), 'modular_fire_escape_02': dict(flat=(.15, .15, .16))},
                tex={FAC + '_brick': dict(tile=1, paint=3), FAC + '_trim_01': T, FAC + '_windows': {}, FAC + '_brick_doors': {}, FAC + '_garage': {}})


def hotel(**k):
    return dict(share='pix_deco', lib={APT: 'a', FAC: 'f'}, build=deco(**k), cap=CAP, far=900, fh=3.1, y0=3.8, mat={**GLASS['mat'], 'white_bar': dict(flat=(.82, .82, .8)), 'trim_eye': dict(flat=(.88, .87, .84))}, tex=APT_TEX)


KITS = {
    'k_deco3': hotel(floors=3, bays=5), 'k_deco2': hotel(floors=2, bays=7), 'k_deco5': hotel(floors=5, bays=5, bands=4), 'k_deco4': hotel(floors=4, bays=6, tower=0),
    'k_brown3': apt(['wDw', 'WWW', 'WWW', '222'], stoop=1.1),
    'k_brown4': apt(['oDow', 'wWWw', 'wWWw', 'wWWw', 'w22w'], stoop=.55),
    'k_walkup': apt(['WdWdW', '2W2W2', '2W2W2', '2W2W2', '2W2W2', '22222'], stoop=.37),
    'k_loft': fac(['SDSS', 'WWWW', 'WWWW', 'WWWW', 'WWWW', 'AAAA'], fire=-4.4),
    'k_ware': fac(['GSSD', 'ttttt', 'ttttt', 'ttttt']),
    'k_mill': fac(['SSDSSS', '2MM22M', '2MM22M', '2MM22M', '2MM22M', '2MM22M', 'mmmmmm'], fire=0.6),
}
