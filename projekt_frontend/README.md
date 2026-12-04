# ProjektFrontend

## Regisztráció és bejelentkezés helyi futtatása

1. Új adatbázisnál importáld a `Backend/database/setup.sql` fájlt MySQL-be. Ezután új és meglévő `maganora` adatbázisnál is importáld sorrendben a `Backend/database/fiokok.sql`, `Backend/database/lekerdezesek.sql` és `Backend/database/regisztracios_adatok.sql`, végül a `Backend/database/idopont_reszletek.sql`, majd a `Backend/database/tanari_profil.sql`, végül a `Backend/database/tanari_media.sql` fájlokat.
2. A `Backend/Szerver-side` mappában futtasd az `npm ci`, majd az `npm start` parancsot. Ha eltérnek a helyi adatbázis-beállításaid, add meg a `DB_HOST`, `DB_PORT`, `DB_USER` és `DB_PASSWORD` értékét környezeti változóként vagy a backend mappájában lévő `.env` fájlban.
3. A `projekt_frontend` mappában futtasd az `npm ci`, majd az `npm start` parancsot. Nyisd meg a [helyi felületet](http://localhost:4200/). Ha a backend nem a 3000-es porton fut, állítsd át a célt a `proxy.conf.json` fájlban.

Regisztrációkor add meg a nevedet, e-mail-címedet és jelszavadat, majd válaszd ki a szerepkörödet és a hozzá tartozó adatokat. A sikeres regisztráció után automatikusan bejelentkezel. A diákfiókhoz új diákrekord tartozik. A korábbi fiókokat és diákrekordokat csak ellenőrzés után, a `fiok_diak` táblában lehet összekapcsolni.

## GET-végpontok

Az alábbi végpontok bejelentkezést igényelnek és a böngésző munkamenetét használják:

- `GET /api/auth/profil` — az aktuális fiók adatai.
- `GET /api/auth/szabad-idopontok?tol=2026-11-01&ig=2026-11-30` — szabad időpontok, opcionális, mindkét végét beleértő dátumszűréssel.
- `GET /api/auth/sajat-idopontok?tol=2026-11-01&ig=2026-11-30` — az aktuális fiókhoz kapcsolt diák időpontjai, opcionális dátumszűréssel.
- `GET /api/auth/havi-osszesites?honap=2026-11` — az adott hónapban szereplő időpontok száma és összesített hossza percekben. Az összeg `null`, mert az adatbázis nem tárol díjakat.

Az időpont diák nélküli (`diak_id IS NULL`) állapotban szabad. A régebbi fiókokhoz kapcsolás nélkül a saját lista üres. A régi általános `/api/diak`, `/api/tanar`, `/api/ertekeles` és `/api/idopont` végpontok biztonsági okból le vannak zárva.

## Tanári média tárolása

A feltöltések alapértelmezés szerint a `Backend/Szerver-side/uploads` mappába kerülnek; ez a mappa nem kerülhet Gitbe, és nem szolgálható ki közvetlenül webszerverrel. A `MEDIA_DIR` környezeti változóval másik, tartós, a webszerver nyilvános mappáján kívüli könyvtár állítható be. A backend folyamatának írási és olvasási joga szükséges. Üzemeltetéskor a fájlokat és a MySQL-adatbázist együtt, rendszeresen mentsd; visszaállításkor mindkettőt állítsd vissza. A feltöltési könyvtárat csak a backend számára tedd hozzáférhetővé. A böngésző a jogosultságot ellenőrző API-n keresztül éri el a fájlokat. A helyi fejlesztéshez a backend mappájában a `npm ci` újrafuttatása szükséges.

## Üzenetek

Az üzenetek használatához az eddigi adatbázis-fájlok után importáld a `Backend/database/chat.sql` fájlt is. A diák egy közzétett tanári adatlapról indíthat beszélgetést; a tanár az Üzenetek oldalon válaszolhat. Az oldal öt másodpercenként frissíti a beszélgetéseket.

## Lemondások és értesítések

Az értesítésekhez importáld a `Backend/database/ertesites.sql` fájlt. A naptárban jövőbeli, foglalt órát indoklással a tanár és a diák is lemondhat. Diák általi lemondáskor az időpont felszabadul, tanári lemondáskor törlődik. A másik résztvevő értesítése bejelentkezés után megjelenik, és az oldalon a tudomásulvételig látható marad.
