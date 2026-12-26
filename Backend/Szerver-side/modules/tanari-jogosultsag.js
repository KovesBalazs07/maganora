// A hiányzó jelentkezés csak külön, felülvizsgált korábbi jogosultsággal fogadható el.
module.exports = (fiok) =>
    fiok.szerepkor === 'tanar' &&
    (fiok.jelentkezes_allapot === 'approved' ||
        (fiok.jelentkezes_allapot == null && Boolean(fiok.korabbi_tanar)));
