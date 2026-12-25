export function paint(canvas, t, { title, scenes, images }) {
  const c = canvas.getContext("2d"),
    i = Math.max(
      0,
      scenes.findLastIndex((s) => s.start <= t),
    ),
    s = scenes[i],
    p = Math.max(0, Math.min(1, (t - s.start) / (s.end - s.start)));
  const ink = "#102e39",
    gold = "#f4c77d",
    paper = "#fff1cf";
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function circle(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  function shape(color, ...pts) {
    c.fillStyle = color;
    c.beginPath();
    for (let j = 0; j < pts.length; j += 2) c.lineTo(pts[j], pts[j + 1]);
    c.fill();
  }
  function lines(str, y, size, max, font = "Arial") {
    c.textAlign = "center";
    c.font = "bold " + size + "px " + font;
    c.fillStyle = paper;
    let words = str.split(/\s+/u),
      rows = [""];
    for (let w of words) {
      let l = rows.at(-1);
      if (l && c.measureText(l + " " + w).width > 626) rows.push(w);
      else rows[rows.length - 1] = (l + " " + w).trim();
    }
    if (rows.length > max && size > 16)
      return lines(str, y, size - 2, max, font);
    rows.forEach((r, j) =>
      c.fillText(r, 360, y + (j - (rows.length - 1) / 2) * size * 1.23, 630),
    );
  }
  c.setTransform(canvas.width / 720, 0, 0, canvas.width / 720, 0, 0);
  rect(0, 0, 720, 1280, ink);
  c.save();
  c.beginPath();
  c.rect(0, 264, 720, 660);
  c.clip();
  c.translate(360, 594);
  let zoom = 1 + 0.09 * p;
  c.scale(zoom, zoom);
  c.translate(-360, -594);
  let im = images[i];
  if (im) {
    let k = Math.max(720 / im.width, 660 / im.height);
    c.drawImage(
      im,
      360 - (im.width * k) / 2,
      594 - (im.height * k) / 2,
      im.width * k,
      im.height * k,
    );
  } else {
    const sky = c.createLinearGradient(0, 264, 0, 900);
    sky.addColorStop(0, "#83aba6");
    sky.addColorStop(0.55, "#f9da9b");
    sky.addColorStop(1, "#aa6750");
    rect(0, 264, 720, 700, sky);
    circle(501, 459 - 30 * p, 108, "#bf4732");
    for (let j = 0; j < 8; j++)
      rect(((j * 179 + 30 * t) % 980) - 200, 330 + j * 39, 190, 6, "#fff3d688");
    shape("#547578", 0, 630, 275, 379, 620, 650, 720, 555, 720, 920, 0, 920);
    shape(paper, 172, 473, 275, 379, 398, 476, 296, 443, 275, 468, 246, 439);
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.moveTo(0, 930);
      for (let x = 0; x <= 730; x += 5)
        c.lineTo(
          x,
          617 +
            j * 92 +
            45 * Math.sin(x / 104 + j * 3 + t * 0.12) +
            25 * Math.cos(x / 56),
        );
      c.lineTo(730, 930);
      c.fillStyle = ["#345760", "#254551", ink][j];
      c.fill();
    }
    c.save();
    c.translate(i % 2 ? 185 : 535, 805);
    rect(-4, -380, 8, 280, ink);
    for (let j = 0; j < 4; j++) {
      let y = -j * 74,
        w = 135 - j * 16;
      rect(-w * 0.63, y - 70, w * 1.26, 80, "#963d2a");
      for (let x = -2; x <= 2; x++)
        rect(x * w * 0.22 - 6, y - 46, 12, 25, gold);
      shape(
        ink,
        -w,
        y - 72,
        -w * 0.78,
        y - 69,
        0,
        y - 133,
        w * 0.78,
        y - 69,
        w,
        y - 72,
        w * 0.78,
        y - 51,
        -w * 0.78,
        y - 51,
      );
    }
    c.restore();
    c.save();
    c.translate(i % 2 ? 523 : 190, 843 + 4 * Math.sin(t * 3));
    c.scale(i % 2 ? -1 : 1, 1);
    shape("#b75a38", -138, 95, -88, -91, 0, -143, 88, -90, 145, 95);
    shape("#f2d59a", -79, -102, 0, -40, 76, -102, 12, 15);
    shape(ink, -84, -96, 18, 4, 82, -96, 45, 90, -36, 90);
    circle(0, -195, 94, ink);
    circle(0, -294, 33, ink);
    circle(8, -182, 78, "#e9b47c");
    shape(
      ink,
      -79,
      -205,
      -62,
      -250,
      4,
      -278,
      75,
      -243,
      86,
      -199,
      28,
      -235,
      -20,
      -209,
    );
    for (let x of [-21, 43])
      rect(x, -184, 13, Math.cos(3 * t + 2) > 0.985 ? 2 : 10, ink);
    rect(8, -140, 21, 4 + 5 * Math.abs(Math.sin(t * 9)), ink);
    c.rotate(0.08 * Math.sin(3 * t));
    rect(-91, -45, 194, 86, paper);
    for (let x of [-98, 98]) {
      rect(x, -58, 12, 111, "#77442e");
      circle(x, 5, 21, "#e9b47c");
    }
    for (let j = 0; j < 3; j++)
      rect(-60, -27 + j * 22, 117 - j * 15, 5, "#98744e");
    c.restore();
  }
  c.restore();
  rect(0, 260, 720, 4, gold);
  rect(0, 924, 720, 4, gold);
  lines(title, 161, 52, 3, "Georgia");
  c.textAlign = "center";
  c.font = "bold 21px Arial";
  c.fillStyle = gold;
  c.fillText(
    "LỊCH SỬ    /    " +
      String(i + 1).padStart(2, "0") +
      "   —   " +
      scenes.length,
    360,
    53,
  );
  if (t >= s.start && t < s.end) lines(s.text, 1060, 41, 4);
  rect(100, 1210, 520, 4, "#42616a");
  rect(100, 1210, 520 * p, 4, gold);
}
