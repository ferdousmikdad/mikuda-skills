# Glass card

**Looks like:** a frosted glass panel: the photo or colours behind it show through, soft and blurred, with a thin bright edge. Common on dark, modern posters.

**Layers:** one group from effect.glass: the shape with a soft shadow, the blurred view behind clipped to it, and a light tint with a thin edge. The words go on top, after it.

**Values**
- Make it after everything that should show through: it takes what can be seen at that moment.
- Blur: 20 to 40 for a card, 60 or more to hide busy detail.
- Tint: white at 8 to 16 on a dark design, the dark colour of the design at 20 to 35 on a light one.
- Corners: about 8% of the card's height. Edge: 1 or 2.
- Text inside: white or the design's light colour, at least 2% of the width tall.

**Commands**
```json
[
  {"do": "shape.ellipse", "as": "spot", "x": 300, "y": 500, "w": 500, "h": 500, "fill": "#7B3CFF", "name": "Colour behind"},
  {"do": "layer.blur", "layer": "spot", "radius": 80},
  {"do": "effect.glass", "as": "card", "x": 160, "y": 760, "w": 760, "h": 300, "round": 26, "blur": 32, "tint_opacity": 12, "name": "Glass card"},
  {"do": "text.add", "as": "words", "text": "Apply now", "font": "Arial-BoldMT", "size": 64, "fill": "#FFFFFF", "center_in": "card", "name": "Card words"}
]
```

**Mistakes**
- Nothing shows through: it was made before the photo or colours behind it.
- Looks like grey plastic: the tint is too strong. Lower tint_opacity.
- Words hard to read: blur more, or tint a little darker.
