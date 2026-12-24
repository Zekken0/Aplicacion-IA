"""Junta las miniaturas en una sola imagen por estilo, en el orden del catalogo (10 por fila, 300x200).

    python minis.py <carpeta con id.webp o id.png> <salida.webp>
"""
import json, sys
from pathlib import Path
from PIL import Image

M = Path(__file__).parent.parent / 'modelos'
c = json.loads((M / 'catalogo.json').read_text()); im = Image.new('RGB', (3000, 200 * -(-len(c) // 10)))
for k, x in enumerate(c): f = next(Path(sys.argv[1]).glob(x['id'] + '.*')); im.paste(Image.open(f).convert('RGB').resize((300, 200)), (k % 10 * 300, k // 10 * 200))
im.save(sys.argv[2], quality=82, method=6)
