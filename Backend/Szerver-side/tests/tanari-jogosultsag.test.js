const { test } = require('node:test');
const assert = require('node:assert/strict');
const jogosult = require('../modules/tanari-jogosultsag');
test('csak jóváhagyott vagy külön felülvizsgált korábbi tanár jogosult', () => {
    for (const allapot of ['pending', 'rejected'])
        for (const korabbi_tanar of [0, 1])
            assert.equal(
                jogosult({ szerepkor: 'tanar', jelentkezes_allapot: allapot, korabbi_tanar }),
                false,
            );
    assert.equal(jogosult({ szerepkor: 'tanar', jelentkezes_allapot: null, korabbi_tanar: 0 }), false);
    assert.equal(jogosult({ szerepkor: 'tanar', jelentkezes_allapot: null, korabbi_tanar: 1 }), true);
    assert.equal(jogosult({ szerepkor: 'tanar', jelentkezes_allapot: 'approved' }), true);
    assert.equal(jogosult({ szerepkor: 'diak', jelentkezes_allapot: 'approved' }), false);
});
