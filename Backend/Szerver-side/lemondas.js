const db = require('../db');

module.exports = function lemondasVegpontok(auth, belepes) {
  auth.post('/naptar/lemondas', belepes, async (req, res) => {
    const { id, indok } = req.body || {};
    if (!Number.isInteger(id) || id < 1 || id > 2147483647 || typeof indok !== 'string' || !indok.trim() || indok.length > 1000) {
      return res.status(400).json({ error: 'Add meg a lemondás indokát, legfeljebb 1000 karakterben.' });
    }
    const kapcsolat = await db.getConnection();
    try {
      await kapcsolat.beginTransaction();
      const [[idopont]] = await kapcsolat.execute(
        `SELECT i.id, i.tanar_id, i.diak_id, i.datum, i.kezdete, i.vege,
                TIMESTAMP(i.datum, i.kezdete) > NOW() AS jovobeli,
                ft.fiok_id AS tanar_fiok_id, fd.fiok_id AS diak_fiok_id
         FROM idopont i LEFT JOIN fiok_tanar ft ON ft.tanar_id = i.tanar_id
         LEFT JOIN fiok_diak fd ON fd.diak_id = i.diak_id WHERE i.id = ? FOR UPDATE`, [id]
      );const db = require('./db');

module.exports = function lemondasVegpontok(auth, belepes) {
  auth.post('/naptar/lemondas', belepes, async (req, res) => {
    const { id, indok } = req.body || {};
    if (!Number.isInteger(id) || id < 1 || id > 2147483647 || typeof indok !== 'string' || !indok.trim() || indok.length > 1000) {
      return res.status(400).json({ error: 'Add meg a lemondás indokát, legfeljebb 1000 karakterben.' });
    }
    const kapcsolat = await db.getConnection();
    try {
      await kapcsolat.beginTransaction();
      const [[idopont]] = await kapcsolat.execute(
        `SELECT i.id, i.tanar_id, i.diak_id, i.datum, i.kezdete, i.vege,
                TIMESTAMP(i.datum, i.kezdete) > NOW() AS jovobeli,
                ft.fiok_id AS tanar_fiok_id, fd.fiok_id AS diak_fiok_id
         FROM idopont i LEFT JOIN fiok_tanar ft ON ft.tanar_id = i.tanar_id
         LEFT JOIN fiok_diak fd ON fd.diak_id = i.diak_id WHERE i.id = ? FOR UPDATE`, [id]
      );
      if (!idopont || (idopont.tanar_fiok_id !== req.fiok.id && idopont.diak_fiok_id !== req.fiok.id)) {
        await kapcsolat.rollback();
        return res.status(404).json({ error: 'Az időpont nem található.' });
      }
      if (!idopont.diak_id || !idopont.jovobeli) {
        await kapcsolat.rollback();
        return res.status(409).json({ error: 'Csak jövőbeli, lefoglalt órát lehet lemondani.' });
      }
      const tanarMondtaLe = idopont.tanar_fiok_id === req.fiok.id;
      const cimzett = tanarMondtaLe ? idopont.diak_fiok_id : idopont.tanar_fiok_id;
      if (!cimzett) {
        await kapcsolat.rollback();
        return res.status(409).json({ error: 'A másik résztvevőhöz nincs fiók kapcsolva, ezért nem tudunk értesítést küldeni.' });
      }
      await kapcsolat.execute(
        'INSERT INTO ertesites (cimzett_fiok_id, kuldo_nev, datum, kezdete, vege, indok) VALUES (?, ?, ?, ?, ?, ?)',
        [cimzett, req.fiok.nev, idopont.datum, idopont.kezdete, idopont.vege, indok.trim()]
      );
      if (tanarMondtaLe) await kapcsolat.execute('DELETE FROM idopont WHERE id = ?', [id]);
      else await kapcsolat.execute('UPDATE idopont SET diak_id = NULL WHERE id = ?', [id]);
      await kapcsolat.commit();
      res.json({ data: { id } });
    } catch (hiba) {
      await kapcsolat.rollback();
      throw hiba;
    } finally { kapcsolat.release(); }
  });

  auth.get('/ertesitesek', belepes, async (req, res) => {
    const [sorok] = await db.execute(
      `SELECT id, kuldo_nev, datum, kezdete, vege, indok, letrehozva
       FROM ertesites WHERE cimzett_fiok_id = ? AND olvasva IS NULL ORDER BY id DESC`, [req.fiok.id]
    );
    res.json({ data: sorok });
  });
  auth.post('/ertesitesek/:id/olvasva', belepes, async (req, res) => {
    if (!/^[1-9]\d*$/.test(req.params.id) || Number(req.params.id) > 2147483647) return res.status(404).json({ error: 'Az értesítés nem található.' });
    const [eredmeny] = await db.execute('UPDATE ertesites SET olvasva = COALESCE(olvasva, NOW()) WHERE id = ? AND cimzett_fiok_id = ?', [req.params.id, req.fiok.id]);
    if (!eredmeny.affectedRows) return res.status(404).json({ error: 'Az értesítés nem található.' });
    res.json({ data: { id: Number(req.params.id) } });
  });
};

      if (!idopont || (idopont.tanar_fiok_id !== req.fiok.id && idopont.diak_fiok_id !== req.fiok.id)) {
        await kapcsolat.rollback();
        return res.status(404).json({ error: 'Az időpont nem található.' });
      }
      if (!idopont.diak_id || !idopont.jovobeli) {
        await kapcsolat.rollback();
        return res.status(409).json({ error: 'Csak jövőbeli, lefoglalt órát lehet lemondani.' });
      }
      const tanarMondtaLe = idopont.tanar_fiok_id === req.fiok.id;
      const cimzett = tanarMondtaLe ? idopont.diak_fiok_id : idopont.tanar_fiok_id;
      if (!cimzett) {
        await kapcsolat.rollback();
        return res.status(409).json({ error: 'A másik résztvevőhöz nincs fiók kapcsolva, ezért nem tudunk értesítést küldeni.' });
      }
      await kapcsolat.execute(
        'INSERT INTO ertesites (cimzett_fiok_id, kuldo_nev, datum, kezdete, vege, indok) VALUES (?, ?, ?, ?, ?, ?)',
        [cimzett, req.fiok.nev, idopont.datum, idopont.kezdete, idopont.vege, indok.trim()]
      );
      if (tanarMondtaLe) await kapcsolat.execute('DELETE FROM idopont WHERE id = ?', [id]);
      else await kapcsolat.execute('UPDATE idopont SET diak_id = NULL WHERE id = ?', [id]);
      await kapcsolat.commit();
      res.json({ data: { id } });
    } catch (hiba) {
      await kapcsolat.rollback();
      throw hiba;
    } finally { kapcsolat.release(); }
  });

  auth.get('/ertesitesek', belepes, async (req, res) => {
    const [sorok] = await db.execute(
      `SELECT id, kuldo_nev, datum, kezdete, vege, indok, letrehozva
       FROM ertesites WHERE cimzett_fiok_id = ? AND olvasva IS NULL ORDER BY id DESC`, [req.fiok.id]
    );
    res.json({ data: sorok });
  });
  auth.post('/ertesitesek/:id/olvasva', belepes, async (req, res) => {
    if (!/^[1-9]\d*$/.test(req.params.id) || Number(req.params.id) > 2147483647) return res.status(404).json({ error: 'Az értesítés nem található.' });
    const [sorok] = await db.execute('SELECT id FROM ertesites WHERE id = ? AND cimzett_fiok_id = ?',[req.params.id, req.fiok.id]);

    if (!sorok.length) {
        return res.status(404).json({ error: 'Az értesítés nem található.' });
    }

    await db.execute('UPDATE ertesites SET olvasva = COALESCE(olvasva, NOW()) WHERE id = ? AND cimzett_fiok_id = ?',[req.params.id, req.fiok.id]);

    res.json({ data: { id: Number(req.params.id) } });
  });
};
