// Силуэт черепа. Координаты в долях диаметра виджета, центр в (0, 0), ось Y вниз.
const Cairo = imports.cairo;

function ellipse(cr, x, y, rx, ry, angle) {
    cr.save();
    cr.translate(x, y);
    cr.rotate(angle);
    cr.scale(rx, ry);
    cr.newSubPath();
    cr.arc(0, 0, 1, 0, Math.PI * 2);
    cr.closePath();
    cr.restore();
}

function drawSkull(cr, alpha) {
    cr.save();
    cr.newPath();
    // EVEN_ODD превращает глазницы, нос и щели между зубами в прозрачные отверстия
    cr.setFillRule(Cairo.FillRule.EVEN_ODD);

    cr.moveTo(0, -0.315);
    cr.curveTo(0.16, -0.315, 0.255, -0.21, 0.255, -0.07);
    cr.curveTo(0.255, 0.0, 0.235, 0.03, 0.225, 0.075);
    cr.curveTo(0.215, 0.135, 0.15, 0.125, 0.14, 0.165);
    cr.lineTo(0.13, 0.26);
    cr.curveTo(0.125, 0.295, 0.06, 0.305, 0, 0.305);
    cr.curveTo(-0.06, 0.305, -0.125, 0.295, -0.13, 0.26);
    cr.lineTo(-0.14, 0.165);
    cr.curveTo(-0.15, 0.125, -0.215, 0.135, -0.225, 0.075);
    cr.curveTo(-0.235, 0.03, -0.255, 0.0, -0.255, -0.07);
    cr.curveTo(-0.255, -0.21, -0.16, -0.315, 0, -0.315);
    cr.closePath();

    ellipse(cr, 0.112, -0.02, 0.075, 0.066, 0.25);
    ellipse(cr, -0.112, -0.02, 0.075, 0.066, -0.25);

    cr.moveTo(0, 0.055);
    cr.curveTo(0.02, 0.075, 0.045, 0.12, 0.032, 0.132);
    cr.curveTo(0.02, 0.142, 0.01, 0.125, 0, 0.125);
    cr.curveTo(-0.01, 0.125, -0.02, 0.142, -0.032, 0.132);
    cr.curveTo(-0.045, 0.12, -0.02, 0.075, 0, 0.055);
    cr.closePath();

    for (let x of [-0.084, -0.042, 0, 0.042, 0.084]) cr.rectangle(x - 0.005, 0.195, 0.01, 0.085);

    cr.setSourceRGBA(1, 1, 1, alpha);
    cr.fill();
    cr.restore();
}
