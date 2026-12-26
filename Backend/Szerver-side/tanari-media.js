const express = require('express');
const multer = require('multer');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const db = require('../db');
const gyoker = path.resolve(process.env.MEDIA_DIR || path.join(__dirname, 'uploads'));
fs.mkdirSync(gyoker, { recursive: true });
const korlatok = { profilkep: 5 * 1024 * 1024, video: 100 * 1024 * 1024, oklevel: 10 * 1024 * 1024 };
const storage = multer.diskStorage({ destination: gyoker, filename: (req, file, cb) => cb(null, randomUUID()) });
const hiba = (res, status, szoveg) => res.status(status).json({error: szoveg});
const torol = fajl => fsp.unlink(path.join(gyoker, fajl)).catch(e => { if (e.code !== 'ENOENT') console.error('Média törlése sikertelen:', e.code); });
async function formatum(fajl) {
  const f = await fsp.open(fajl, 'r'); const b = Buffer.alloc(4096); let n;
  try { n = (await f.read(b, 0, b.length, 0)).bytesRead; } finally { await f.close(); }
  if (n >= 8 && b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
  if (n >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255) return 'image/jpeg';
  if (n >= 12 && b.toString('ascii',0,4) === 'RIFF' && b.toString('ascii',8,12) === 'WEBP') return 'image/webp';
  if (n >= 12 && b.toString('ascii',4,8) === 'ftyp' && ['isom','iso2','iso3','iso4','iso5','iso6','mp41','mp42','avc1','M4V ','dash'].includes(b.toString('ascii',8,12))) return 'video/mp4';
  if (n >= 12 && b.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])) && b.subarray(4,n).includes(Buffer.from('webm'))) return 'video/webm';
  return null;
}
function feltoltes(req,res,next) {
  const tipus = req.params.tipus;
  if (!Object.hasOwn(korlatok, tipus)) return hiba(res,400,'Ismeretlen fájltípus.');
  multer({storage, limits:{fileSize:korlatok[tipus],files:1,fields:4,fieldSize:2048}}).single('fajl')(req,res,err => {
    if (err) return hiba(res,400,err.code === 'LIMIT_FILE_SIZE' ? 'A fájl meghaladja a megengedett méretet.' : 'A feltöltés nem sikerült. Ellenőrizd a kiválasztott fájlt.');
    next();
  });
}
function sorAdatok(r) { return {id:r.id, tipus:r.tipus, cim:r.cim, leiras:r.leiras, sorrend:r.sorrend}; }
async function kepKuldes(req,res,nyilvanos) {
  if (!/^\d+$/.test(req.params.id)) return hiba(res,404,'A fájl nem található.');
  const sql = nyilvanos
    ? 'SELECT m.fajlnev, m.mime FROM tanari_media m JOIN tanari_profil p ON p.tanar_id = m.tanar_id AND p.publikus = 1 WHERE m.id = ?'
    : 'SELECT fajlnev, mime FROM tanari_media WHERE id = ? AND tanar_id = ?';
  const [rows] = await db.execute(sql, nyilvanos ? [req.params.id] : [req.params.id,req.tanarId]);
  if (!rows.length || !/^[0-9a-f-]{36}$/.test(rows[0].fajlnev)) return hiba(res,404,'A fájl nem található.');
  res.set({'Content-Type':rows[0].mime,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cache-Control':'private, no-store','Content-Disposition':'inline'});
  res.sendFile(path.join(gyoker,rows[0].fajlnev), { dotfiles:'deny' }, err => { if (err && !res.headersSent) hiba(res,404,'A fájl nem található.'); });
}
const nyilvanos = express.Router();
nyilvanos.get('/media/:id', (req,res) => kepKuldes(req,res,true));
nyilvanos.get('/tanarok/:id/media', async (req,res) => {
  if (!/^\d+$/.test(req.params.id)) return hiba(res,404,'Az adatlap nem található.');
  const [[profil]] = await db.execute('SELECT tanar_id FROM tanari_profil WHERE tanar_id = ? AND publikus = 1',[req.params.id]);
  if (!profil) return hiba(res,404,'Az adatlap nem található.');
  const [rows] = await db.execute('SELECT id, tipus, cim, leiras, sorrend FROM tanari_media WHERE tanar_id = ? ORDER BY sorrend,id',[req.params.id]);
  res.set('Cache-Control','no-store').json({data:rows.map(sorAdatok)});
});
function sajat(auth, belepes) {
  async function tanar(req,res,next) {
    if (req.fiok.szerepkor !== 'tanar') return hiba(res,403,'Feltöltést csak tanár kezelhet.');
    const [[row]] = await db.execute('SELECT tanar_id FROM fiok_tanar WHERE fiok_id = ?',[req.fiok.id]);
    if (!row) return hiba(res,403,'A fiókhoz nem tartozik tanári rekord.');
    req.tanarId = row.tanar_id; next();
  }
  auth.get('/media',belepes,tanar,async(req,res)=>{
    const [rows] = await db.execute('SELECT id, tipus, cim, leiras, sorrend FROM tanari_media WHERE tanar_id = ? ORDER BY sorrend,id',[req.tanarId]);
    res.json({data:rows.map(sorAdatok)});
  });
  auth.get('/media/:id',belepes,tanar,(req,res)=>kepKuldes(req,res,false));
  auth.post('/media/:tipus',belepes,tanar,feltoltes,async(req,res)=>{
    if (!req.file) return hiba(res,400,'Válassz egy fájlt.');
    const uj = req.file.filename; let siker = false; let regi = [];
    try {
      const mime = await formatum(req.file.path);
      const kep = ['image/jpeg','image/png','image/webp']; const video = ['video/mp4','video/webm'];
      if (!(req.params.tipus === 'video' ? video : kep).includes(mime)) return hiba(res,400,'A fájl tartalma nem támogatott formátumú.');
      const cim = req.body.cim || '', leiras = req.body.leiras || '';
      if (req.params.tipus === 'oklevel' && (req.body.jovahagyas !== 'true' || typeof cim !== 'string' || !cim.trim() || cim.length > 150 || typeof leiras !== 'string' || leiras.length > 500)) return hiba(res,400,'Add meg az oklevél címét és erősítsd meg a közzétételi jogosultságot.');
      const c = await db.getConnection();
      try {
        await c.beginTransaction();
        await c.execute('SELECT id FROM tanar WHERE id = ? FOR UPDATE',[req.tanarId]);
        if(req.params.tipus === 'oklevel') {
          const [[{db:darab}]] = await c.execute("SELECT COUNT(*) AS db FROM tanari_media WHERE tanar_id = ? AND tipus = 'oklevel'",[req.tanarId]);
          if (darab >= 10) { await c.rollback(); return hiba(res,400,'Legfeljebb 10 oklevél tölthető fel.'); }
        } else {
          const [old] = await c.execute('SELECT fajlnev FROM tanari_media WHERE tanar_id = ? AND tipus = ?',[req.tanarId,req.params.tipus]); regi = old.map(x=>x.fajlnev);
          await c.execute('DELETE FROM tanari_media WHERE tanar_id = ? AND tipus = ?',[req.tanarId,req.params.tipus]);
        }
        const [insert] = await c.execute('INSERT INTO tanari_media (tanar_id,tipus,fajlnev,mime,meret,cim,leiras,sorrend) VALUES (?,?,?,?,?,?,?,?)',[req.tanarId,req.params.tipus,uj,mime,req.file.size,cim.trim(),leiras.trim(),0]);
        await c.commit(); siker = true;
        await Promise.all(regi.map(torol));
        res.status(201).json({data:{id:insert.insertId}});
      } catch(e) { await c.rollback(); throw e; } finally { c.release(); }
    } finally { if (!siker) await torol(uj); }
  });
  auth.put('/media/:id',belepes,tanar,async(req,res)=>{
    const {cim,leiras,sorrend} = req.body || {};
    if (!/^\d+$/.test(req.params.id) || typeof cim !== 'string' || !cim.trim() || cim.length > 150 || typeof leiras !== 'string' || leiras.length > 500 || !Number.isInteger(sorrend) || sorrend < 0 || sorrend > 10000) return hiba(res,400,'Ellenőrizd a címet, a leírást és a sorrendet.');
    const [sorok] = await db.execute("SELECT id FROM tanari_media WHERE id = ? AND tanar_id = ? AND tipus = 'oklevel'",[req.params.id, req.tanarId]);

    if (!sorok.length) return hiba(res, 404, 'Az oklevél nem található.');

    await db.execute("UPDATE tanari_media SET cim=?, leiras=?, sorrend=? WHERE id=? AND tanar_id=? AND tipus='oklevel'",[cim.trim(), leiras.trim(), sorrend, req.params.id, req.tanarId]);
    res.json({ data: { id: Number(req.params.id) } });
  });
  auth.delete('/media/:id',belepes,tanar,async(req,res)=>{
    if (!/^\d+$/.test(req.params.id)) return hiba(res,404,'A fájl nem található.');
    const [rows] = await db.execute('SELECT fajlnev FROM tanari_media WHERE id=? AND tanar_id=?',[req.params.id,req.tanarId]);
    if (!rows.length) return hiba(res,404,'A fájl nem található.');
    await db.execute('DELETE FROM tanari_media WHERE id=? AND tanar_id=?',[req.params.id,req.tanarId]);
    await torol(rows[0].fajlnev); res.status(204).end();
  });
}
module.exports = { nyilvanos, sajat };