"""Copy models built by prep-car.py into dist/models and write dist/js/carlist.js and CREDITS.md.

usage: make-carlist.py built_dir picks.json
"""
import json
import shutil
import sys
from pathlib import Path

built, picks = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text())
root = Path(__file__).resolve().parent.parent
# id: name, engine line, hp, torque Nm, mass kg, top km/h, grip, redline, cylinders, turbo
CARS = {
    'gt86': ('Toyota GT86', '2.0L boxer four  |  RWD', 205, 250, 1250, 226, 1.50, 7400, 4, 0),
    'supra': ('Toyota GR Supra', '3.0L I6 turbo  |  RWD', 382, 500, 1520, 250, 1.60, 7000, 6, 1),
    'm2': ('BMW M2', '3.0L I6 turbo  |  RWD', 365, 500, 1570, 270, 1.60, 7000, 6, 1),
    'm8': ('BMW M8 Competition', '4.4L V8 turbo  |  AWD', 617, 750, 1885, 305, 1.66, 7200, 8, 1),
    'm3e30': ('BMW M3 (E30)', '2.3L four  |  RWD  |  1986', 192, 230, 1200, 235, 1.46, 7250, 4, 0),
    'm3e36': ('BMW M3 (E36)', '3.2L I6  |  RWD', 321, 350, 1460, 250, 1.52, 7900, 6, 0),
    'c63': ('Mercedes-AMG C63 Coupe', '4.0L V8 turbo  |  RWD', 503, 700, 1730, 290, 1.60, 7000, 8, 1),
    'a45': ('Mercedes-AMG A45', '2.0L I4 turbo  |  AWD', 376, 475, 1550, 270, 1.62, 6700, 4, 1),
    'e63': ('Mercedes-AMG E63 S Wagon', '4.0L V8 turbo  |  AWD', 603, 850, 2070, 290, 1.62, 7000, 8, 1),
    'amggt': ('Mercedes-AMG GT', '4.0L V8 turbo  |  RWD', 469, 630, 1615, 312, 1.64, 7200, 8, 1),
    'amggtr': ('Mercedes-AMG GT R', '4.0L V8 turbo  |  RWD', 577, 700, 1630, 318, 1.70, 7200, 8, 1),
    'amgbs': ('Mercedes-AMG GT Black Series', '4.0L V8 turbo  |  RWD', 720, 800, 1615, 325, 1.74, 7200, 8, 1),
    'c8': ('Corvette C8 Stingray', '6.2L V8  |  mid-engine', 495, 637, 1655, 312, 1.64, 6600, 8, 0),
    'c8dh': ('Corvette C8 Carbon Flash', '6.2L V8  |  mid-engine', 495, 637, 1650, 312, 1.64, 6600, 8, 0),
    'p1': ('McLaren P1', '3.8L V8 hybrid  |  RWD', 903, 978, 1490, 350, 1.74, 8300, 8, 1),
    'm570': ('McLaren 570S', '3.8L V8 turbo  |  RWD', 562, 600, 1440, 328, 1.68, 8500, 8, 1),
    'huracan': ('Lamborghini Huracan', '5.2L V10  |  AWD', 602, 560, 1550, 325, 1.66, 8500, 10, 0),
    'huracanf': ('Lamborghini Huracan Widebody', '5.2L V10  |  custom kit', 640, 600, 1500, 320, 1.70, 8500, 10, 0),
    'aventador': ('Lamborghini Aventador', '6.5L V12  |  AWD', 690, 690, 1625, 350, 1.66, 8500, 12, 0),
    'countach': ('Lamborghini Countach LPI 800-4', '6.5L V12 hybrid  |  AWD', 803, 720, 1595, 355, 1.68, 8500, 12, 0),
    'p911': ('Porsche 911 Carrera 4S', '3.0L flat six turbo  |  AWD', 443, 530, 1565, 306, 1.66, 7500, 6, 1),
    'p930': ('Porsche 911 Turbo (930)', '3.3L flat six turbo  |  1975', 296, 412, 1300, 260, 1.48, 6800, 6, 1),
    'gt3': ('Porsche 911 GT3', '4.0L flat six  |  RWD', 494, 460, 1430, 312, 1.72, 9000, 6, 0),
    'r34': ('Nissan Skyline GT-R R34', '2.6L I6 turbo  |  AWD', 330, 392, 1560, 265, 1.60, 8000, 6, 1),
    'rx7': ('Mazda RX-7 FC', '1.3L rotary turbo  |  RWD', 200, 265, 1270, 240, 1.48, 7500, 4, 1),
    'miata': ('Mazda MX-5 Miata (NA)', '1.6L four  |  RWD', 115, 135, 990, 195, 1.46, 7000, 4, 0),
    'mustang': ('Ford Mustang Roush Stage 3', '5.0L supercharged V8  |  RWD', 710, 824, 1790, 300, 1.60, 7400, 8, 1),
    'db11': ('Aston Martin DB11', '5.2L V12 turbo  |  RWD', 600, 700, 1770, 322, 1.62, 7000, 12, 1),
    'r8': ('Audi R8', '5.2L V10  |  AWD', 525, 530, 1620, 316, 1.64, 8700, 10, 0),
    'sf90': ('Ferrari SF90 Stradale', '4.0L V8 hybrid  |  AWD', 986, 900, 1570, 340, 1.74, 8000, 8, 1),
    'm340i': ('BMW M340i Touring', '3.0L I6 turbo  |  AWD  |  wagon', 374, 500, 1745, 250, 1.60, 7000, 6, 1),
    'c43': ('Mercedes-AMG C43 Sedan', '3.0L V6 turbo  |  AWD', 385, 520, 1660, 250, 1.60, 6500, 6, 1),
    'm3f80': ('BMW M3 Sedan (F80)', '3.0L I6 turbo  |  RWD', 425, 550, 1520, 280, 1.64, 7600, 6, 1),
    'f488': ('Ferrari 488 Pista', '3.9L V8 turbo  |  RWD', 710, 770, 1385, 340, 1.76, 8000, 8, 1),
    'enzo': ('Ferrari Enzo', '6.0L V12  |  RWD', 651, 657, 1370, 355, 1.72, 8200, 12, 0),
    'gtr': ('Nissan GT-R R35 Tuned', '3.8L V6 turbo  |  AWD', 600, 652, 1750, 315, 1.70, 7100, 6, 1),
    'kenmeri': ('Nissan Skyline Kenmeri', '2.0L I6  |  RWD  |  1973', 160, 177, 1145, 200, 1.42, 7500, 6, 0),
    'challenger': ('Dodge Challenger', '6.2L supercharged V8  |  RWD', 717, 889, 2000, 320, 1.55, 6300, 8, 1),
    'camaro': ('Chevrolet Camaro 1970 Pro Touring', '7.0L V8  |  RWD', 505, 637, 1600, 280, 1.56, 7000, 8, 0),
    'gallardo': ('Lamborghini Gallardo', '5.2L V10  |  AWD', 552, 540, 1500, 320, 1.64, 8500, 10, 0),
    'sian': ('Lamborghini Sian FKP 37', '6.5L V12 hybrid  |  AWD', 808, 720, 1620, 355, 1.70, 8500, 12, 0),
    'urus': ('Lamborghini Urus', '4.0L V8 turbo  |  AWD SUV', 641, 850, 2200, 305, 1.58, 6800, 8, 1),
}
MAKERS = ['toyota', 'bmw', 'mercedes', 'corvette', 'mclaren', 'lamborghini', 'porsche', 'nissan', 'mazda', 'ford', 'dodge', 'chevrolet', 'aston', 'audi', 'ferrari']
# these face backwards in the source model
FLIP = {'m340i', 'm3f80', 'huracanf', 'countach', 'urus', 'kenmeri', 'camaro', 'db11', 'f488'}
LICENCE = {'by': 'CC BY 4.0', 'by-sa': 'CC BY-SA 4.0', 'cc0': 'CC0'}

(root / 'dist/models').mkdir(exist_ok=True)
cars, credits = [], []
for cid, row in CARS.items():
    stats = built / (cid + '.json')
    if not stats.exists():
        print('missing', cid)
        continue
    m, p = json.loads(stats.read_text()), picks[cid]
    name, engine, hp, tq, mass, top, mu, redline, cyl, turbo = row
    shutil.copy(built / (cid + '.js'), root / 'dist/models' / (cid + '.js'))
    lic = LICENCE[p['lic']]
    cars.append(dict(id=cid, name=name, tag=f'{engine}  |  {hp} hp', kw=round(hp * 0.7457), tq=tq, mass=mass, top=top, mu=mu, redline=redline,
                     cyl=cyl, turbo=turbo, wb=m['wb'], size=m['size'], paint=m['paint'], textured=m['textured'], steer=m['steer'] is not None, flip=cid in FLIP,
                     credit=f"Model by {p['user']} ({lic})"))
    credits.append(f"| {name} | [{p['name']}](https://sketchfab.com/3d-models/{p['uid']}) | {p['user']} | {lic} |")
cars.sort(key=lambda c: MAKERS.index(next(k for k in MAKERS if k in c['name'].lower())))

(root / 'dist/js/carlist.js').write_text("'use strict';\n// generated by tools/make-carlist.py\nconst MODEL_CARS = [\n"
                                        + ''.join('  ' + json.dumps(c) + ',\n' for c in cars) + '];\n')
(root / 'CREDITS.md').write_text("""# Car model credits

Sketchfab models shared by their authors under Creative Commons licences, obtained through the
[Objaverse](https://huggingface.co/datasets/allenai/objaverse) dataset. Each was changed for this game: rescaled,
wheels separated, mesh simplified, textures shrunk, Draco-compressed and repainted. Models under CC BY-SA stay
under CC BY-SA in their converted form. Licences: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

| Car in game | Source model | Author | Licence |
| --- | --- | --- | --- |
""" + '\n'.join(sorted(credits)) + """
| Ferrari 458 Spider | Ferrari 458 (three.js examples) | [vicent091036](https://sketchfab.com/vicent091036) | CC BY 4.0 |
| Concept GT, Volt 07 | [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) | Eric Chadwick / DGG | CC BY 4.0 |
""")
print(len(cars), 'cars')
