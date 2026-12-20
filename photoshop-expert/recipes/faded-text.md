# Faded big text

**Looks like:** a huge word behind everything, very light or nearly the colour of the background, often cut by the photo in front. It fills space and sets the mood.

**Layers:** the big text just above the background, its opacity low, and a soft mask so it fades out.

**Values**
- Size: wider than the design, so it runs off one or both sides, or 90 to 120% of the width.
- Opacity 6 to 15 on a dark ground, or the background colour a little lighter or darker at 100.
- A soft mask, about 10% of the design's height, fades its lower part.
- It goes behind the person and the title, never in front.

**Commands**
```json
[
  {"do": "text.add", "as": "big", "text": "DESIGN", "font": "Arial-Black", "fit_w": 1200, "fill": "#FFFFFF", "align": "center", "x": 540, "y": 520, "name": "Big word"},
  {"do": "layer.blend", "layer": "big", "opacity": 10},
  {"do": "layer.mask", "layer": "big", "x": -100, "y": 100, "w": 1280, "h": 330, "soft": 120}
]
```

**Mistakes**
- It fights the title: too strong. Lower the opacity.
- It sits in front of the person: move it with layer.order to just above the background.
