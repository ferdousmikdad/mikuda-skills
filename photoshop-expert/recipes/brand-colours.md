# Brand colours

**Looks like:** the same design, but as if it always belonged to the person's brand.

**Layers:** none of its own. It decides the colour of every other layer before the plan is written.

**Values:**
1. List what each colour of the liked picture *does*: ground (the biggest area), main (big shapes and strips), accent (one or two small things that call), ink (text).
2. Give each job to a brand colour by how light and how strong it is, not by its order. The calmest takes the ground, the strongest the accent.
3. Only one or two brand colours? Make the others from them: a very light one for the ground (90% white), a very dark one for ink (70% black). Never bring in a new strong colour.
4. Keep the shares: about 60% ground, 30% main, 10% accent.
5. Text must stand out: white on dark or ink on light. On a strong yellow, orange or light green use ink, never white.
6. The logo keeps its own colours. Put it on a plain area where it can be read.
7. Pull a photo a little towards the brand with a soft colour layer at 10 to 15%, never on skin alone.

**Commands:** a light ground, a strip in the main colour, and one small accent:

```json
[
  {"do": "shape.box", "as": "ground", "x": 0, "y": 0, "w": 1080, "h": 1350, "fill": "#F1F0F7", "name": "Ground"},
  {"do": "shape.box", "as": "strip", "x": 60, "y": 120, "w": 620, "h": 130, "fill": "#463A96", "name": "Strip"},
  {"do": "shape.box", "as": "accent", "x": 60, "y": 270, "w": 220, "h": 54, "round": 27, "fill": "#FFC800", "name": "Accent"}
]
```

**Mistakes:** swapping colours one for one; every brand colour used equally much; white text on yellow; a logo on a busy photo; changing a brand colour "a little".
