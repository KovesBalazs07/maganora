# Magánóra – Telepítési és indítási útmutató

## 1. Szükséges programok

A projekt másik számítógépen történő futtatásához szükséges:

- Node.js 22 vagy újabb
- npm
- MySQL 8.x
- Visual Studio Code (ajánlott)
- phpMyAdmin (opcionális, az adatbázis kezeléséhez)

## 2. A projekt letöltése

1. Töltsd le a projektet a Google Drive-ról.
2. Csomagold ki egy tetszőleges mappába.
3. Nyisd meg a projektet Visual Studio Code-ban.

## 3. Adatbázis létrehozása

1. Indítsd el a MySQL-szervert.
2. Nyisd meg a phpMyAdmin felületét.
3. Hozd létre a `maganora` adatbázist, vagy futtasd a `Backend/database/setup.sql` fájlt.
4. Futtasd le a szükséges további SQL-fájlokat a megfelelő sorrendben.

Az SQL-fájlok jelenlegi tervezett sorrendje:

1. `setup.sql`
2. `fiokok.sql`
3. `regisztracios_adatok.sql`
4. `lekerdezesek.sql`
5. `idopont_reszletek.sql`
6. `tanari_profil.sql`
7. `tanari_media.sql`
8. `chat.sql`
9. `ertesites.sql`
10. `tanari_jelentkezes.sql`
11. `admin_jogosultsag.sql`
12. `korabbi_tanar_jogosultsag.sql`
13. `jelentkezes_dokumentum.sql`

Meglévő telepítésnél csak a még nem alkalmazott migrációkat futtasd, a fenti sorrendben, előzetesen kiválasztva a megfelelő adatbázist. Az utolsó két migráció nem módosítja a meglévő fiókokat.

## Tanári jelentkezések elbírálása helyi fejlesztéshez

A `tanari_jelentkezes.sql`, majd az `admin_jogosultsag.sql` migrációt a kiválasztott helyi adatbázison kell lefuttatni a backend indítása előtt. Az adminisztrátori jog külön jogosultság, nem nyilvános regisztrációs szerepkör. Az első admint csak egy kifejezetten kiválasztott, már létező fiók azonosítójával lehet kijelölni. Kizárólag erre jogosult helyi operátor használja a parancsot; a hozzáférést az operációs rendszer és a megfelelő adatbázis-jogosultságok védik. A parancs csak explicit engedélyezéssel és loopback MySQL-hoszttal fut, de az operátornak kell ellenőriznie, hogy az adatbázis valóban helyi fejlesztői példány, nem alagúton elért megosztott vagy éles adatbázis. A környezeti változók a backend szokásos `.env` fájljából vagy a terminálból jönnek; a jelszót ne add meg a parancssorban.

PowerShellben, a `Backend/Szerver-side` mappából, miután a helyi `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` és `DB_NAME` be van állítva:

```powershell
$env:MENTORA_LOCAL_REVIEW = '1'
node admin-operator.js grant <létező-fiókazonosító>
node jelentkezes-operator.js list
node jelentkezes-operator.js approve <fiókazonosító>
node jelentkezes-operator.js reject <fiókazonosító>
Remove-Item Env:MENTORA_LOCAL_REVIEW
```

A kijelölt admin bejelentkezve a `/admin/jelentkezesek` oldalon bírálhat el. A webes döntés a bejelentkezett fiók azonosítóját, az operátori döntés a helyi operátort rögzíti. Mindkét út ugyanazt a tranzakciós elbírálást használja. A jóváhagyás nem hoz létre és nem tesz közzé tanári adatlapot; az elutasított fiók nem kap tanári hozzáférést. A migráció nem hoz létre jelentkezést a korábbi tanárokhoz, és nem törli profiljukat vagy foglalásaikat; hozzáférésük a következő bekezdés szerinti felülvizsgálatot igényel. A már bejelentkezett felhasználó felületi állapota a jóváhagyás után frissítéssel vagy új bejelentkezéssel frissül.

A `korabbi_tanar_jogosultsag.sql` üres engedélyezési listát hoz létre. A jelentkezés nélküli korábbi tanárok tanári műveletei a fiók egyedi felülvizsgálatáig szünetelnek; a jogosult korábbi tanárt külön, ellenőrzött operátori döntéssel kell a listához adni. Függő vagy elutasított jelentkezést a lista sem ír felül. A korábban engedély nélkül létrehozott profilokat és időpontokat külön kell felülvizsgálni; a migráció nem törli őket.

## 4. Backend beállítása

Nyisd meg a terminált a következő mappában:

`Backend/Szerver-side`

Telepítsd a szükséges csomagokat:

```bash
npm ci
```

Hozz létre egy `.env` fájlt ugyanebben a mappában:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=maganora
PORT=3000
```

A `DB_PASSWORD` értékét állítsd be a helyi MySQL-felhasználó jelszavára.

A backend indítása:

```bash
npm run dev
```

A szerver elérhetősége:

`http://127.0.0.1:3000/api`

Az adatbázis-kapcsolat ellenőrzése:

`http://127.0.0.1:3000/api/health`

Sikeres működés esetén az eredmény:

```json
{
  "status": "ok",
  "database": "ok"
}
```

## 5. Frontend telepítése és indítása

Nyiss egy másik terminált a frontend gyökérmappájában.

Telepítsd a függőségeket:

```bash
npm ci
```

Indítsd el az Angular fejlesztői szervert:

```bash
ng serve
```

A weboldal elérhetősége:

`http://localhost:4200`

## 6. API-proxy

A frontend a `proxy.conf.json` fájlon keresztül továbbítja az API-kéréseket a backendnek.

A jelenlegi beállítás:

```json
{
  "/api/**": {
    "target": "http://127.0.0.1:3000"
  }
}
```

Ezért a backendnek a 3000-es porton kell futnia.

## 7. Fontos fájlok

- `Backend/database/` – adatbázis SQL-fájljai
- `Backend/Szerver-side/` – backend forráskódja
- `package.json` – projektfüggőségek
- `package-lock.json` – rögzített csomagverziók
- `angular.json` – Angular konfiguráció
- `proxy.conf.json` – API-proxy beállítás

## 8. Biztonsági tudnivalók

- A `.env` fájlt ne töltsd fel nyilvános tárhelyre.
- A `node_modules` mappákat nem szükséges megosztani.
- Az adatbázis adatait külön kell áttelepíteni, ha a meglévő felhasználói fiókokat is meg szeretnéd tartani.
- A feltöltött médiafájlokról külön biztonsági másolatot kell készíteni, ha meg szeretnéd őrizni őket.

---

**Projekt:** Magánóra  
**Technológia:** Angular, Node.js, Express, MySQL

