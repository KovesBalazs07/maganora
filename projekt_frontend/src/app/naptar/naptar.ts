import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FiokService, fiokHibauzenet } from '../kozos/fiok.service';
import { tantargyak, tanulasiCelok, megnevezes } from '../kozos/idopont-opciok';
import { foglalhato } from '../kozos/foglalhatosag';

interface Idopont {
    id: number;
    datum: string;
    kezdete: string;
    vege: string;
    tipus: string;
    diak_id: number | null;
    jovobeli: number;
    tanar_id: number;
    tanarnak_van_fiokja: number;
    tanar_nev: string;
    diak_nev: string | null;
    tantargy: string | null;
    celok: string[];
}

@Component({
    imports: [FormsModule, RouterLink],
    selector: 'app-naptar',
    templateUrl: './naptar.html',
    styleUrls: ['./naptar.css', './naptar-diak.css'],
})
export class Naptar {
    private readonly route = inject(ActivatedRoute);
    private readonly ma = new Date();
    private readonly honapFormatum = new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'long' });
    private readonly http = inject(HttpClient);
    protected readonly fiok = inject(FiokService);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly honap = signal(new Date(this.ma.getFullYear(), this.ma.getMonth(), 1));
    protected readonly kivalasztottDatum = signal<Date | null>(null);
    protected napvaltas = 0;
    protected readonly napnevek = ['Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat', 'Vasárnap'];
    protected readonly szerepkor = signal('');
    protected readonly idopontok = signal<Idopont[]>([]);
    protected readonly hiba = signal('');
    protected readonly betoltes = signal(false);
    protected readonly mentes = signal(false);
    protected readonly siker = signal('');
    protected readonly foglalasiSiker = signal<{ tanar: string; datum: string; ido: string } | null>(null);
    protected readonly foglalando = signal<Idopont | null>(null);
    protected lemondasId: number | null = null;
    protected lemondasIndok = '';
    protected kezdete = '09:00';
    protected vege = '10:00';
    protected tipus = 'online';
    protected tantargy = '';
    protected celok: string[] = [];
    protected readonly tantargyak = tantargyak;
    protected readonly tanulasiCelok = tanulasiCelok;
    protected readonly megnevezes = megnevezes;
    protected keresesNev = '';
    protected szurtTanarId: number | null = null;
    protected keresesTantargy = '';
    protected keresesTipus = '';
    protected keresesCel = '';
    protected szurokNyitva = false;
    protected readonly kivalasztottTanarNeve = signal('');

    protected get aktivSzurokSzama(): number {
        return [this.keresesTantargy, this.keresesTipus, this.keresesCel].filter(Boolean).length;
    }

    protected celValt(cel: string, kijelolve: boolean): void {
        this.celok = kijelolve
            ? this.celok.includes(cel)
                ? this.celok
                : [...this.celok, cel]
            : this.celok.filter((ertek) => ertek !== cel);
    }

    protected megfelel(idopont: Idopont): boolean {
        if (this.szurtTanarId && idopont.tanar_id !== this.szurtTanarId) return false;
        const tanarNeve = idopont.tanar_nev.toLocaleLowerCase('hu');
        const keresettNev = this.keresesNev.trim().toLocaleLowerCase('hu');
        if (!tanarNeve.includes(keresettNev)) return false;
        if (this.keresesTantargy && idopont.tantargy !== this.keresesTantargy) return false;
        if (this.keresesTipus && idopont.tipus !== this.keresesTipus) return false;
        if (this.keresesCel && !idopont.celok.includes(this.keresesCel)) return false;
        return true;
    }
    protected get honapNeve(): string {
        return this.honapFormatum.format(this.honap());
    }
    protected get napok(): (number | null)[] {
        const datum = this.honap();
        const elsoNap = (datum.getDay() + 6) % 7;
        const napokSzama = new Date(datum.getFullYear(), datum.getMonth() + 1, 0).getDate();
        const naptarNapjai: (number | null)[] = [];
        for (let nap = 0; nap < elsoNap; nap++) naptarNapjai.push(null);
        for (let nap = 1; nap <= napokSzama; nap++) naptarNapjai.push(nap);
        return naptarNapjai;
    }
    protected get kivalasztottSzoveg(): string {
        const datum = this.kivalasztottDatum();
        return datum ? this.datumSzoveg(datum) : '';
    }

    constructor() {
        this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
            const rawId = params.get('tanar');
            const id = rawId && /^[1-9]\d{0,9}$/.test(rawId) ? Number(rawId) : 0;
            this.szurtTanarId = id > 0 && id <= 2147483647 ? id : null;
            this.kivalasztottTanarNeve.set('');
            if (this.szurtTanarId) {
                this.http.get<{ data: { megjelenitett_nev: string } }>(`/api/tanarok/${id}`).subscribe({
                    next: ({ data }) => {
                        if (this.szurtTanarId === id) this.kivalasztottTanarNeve.set(data.megjelenitett_nev);
                    },
                    error: () => {},
                });
            }
            const honap = params.get('honap');
            if (this.szurtTanarId && honap && /^(?:[1-9]\d{3})-(?:0[1-9]|1[0-2])$/.test(honap)) {
                const [ev, ho] = honap.split('-').map(Number);
                this.honap.set(new Date(ev, ho - 1, 1));
            }
        });
        this.fiok.allapotBetoltese().subscribe({
            next: () => this.betolt(),
            error: (hiba: unknown) => this.hiba.set(fiokHibauzenet(hiba)),
        });
    }

    private datumKulcs(datum: Date): string {
        return [
            datum.getFullYear(),
            String(datum.getMonth() + 1).padStart(2, '0'),
            String(datum.getDate()).padStart(2, '0'),
        ].join('-');
    }

    private datumSzoveg(datum: Date): string {
        return new Intl.DateTimeFormat('hu-HU', { dateStyle: 'long' }).format(datum);
    }

    private foglalasReszletei(idopont: Idopont): { tanar: string; datum: string; ido: string } {
        const reszek = /^(\d{4})-(\d{2})-(\d{2})$/.exec(idopont.datum || '');
        const datum = reszek ? new Date(Number(reszek[1]), Number(reszek[2]) - 1, Number(reszek[3])) : null;
        const kezdet = /^\d{2}:\d{2}/.exec(idopont.kezdete || '')?.[0] ?? '';
        const veg = /^\d{2}:\d{2}/.exec(idopont.vege || '')?.[0] ?? '';
        return {
            tanar: idopont.tanar_nev?.trim() || '',
            datum: datum && this.datumKulcs(datum) === idopont.datum ? this.datumSzoveg(datum) : '',
            ido: kezdet && veg ? `${kezdet}–${veg}` : kezdet || veg,
        };
    }

    protected get belepesiParameterek(): { tanar: number; honap: string } | null {
        return this.szurtTanarId
            ? { tanar: this.szurtTanarId, honap: this.datumKulcs(this.honap()).slice(0, 7) }
            : null;
    }

    protected honapotValt(eltolas: number): void {
        this.foglalando.set(null);
        const datum = this.honap();
        this.honap.set(new Date(datum.getFullYear(), datum.getMonth() + eltolas, 1));
        this.betolt();
    }

    protected napotValaszt(nap: number): void {
        this.foglalando.set(null);
        const datum = this.honap();
        const ujDatum = new Date(datum.getFullYear(), datum.getMonth(), nap);
        const elozo = this.kivalasztottDatum();
        if (this.szerepkor() === 'diak' && (!elozo || this.datumKulcs(elozo) !== this.datumKulcs(ujDatum)))
            this.napvaltas++;
        this.kivalasztottDatum.set(ujDatum);
    }

    protected kivalasztottNap(nap: number): boolean {
        const kivalasztott = this.kivalasztottDatum();
        const datum = this.honap();
        return (
            kivalasztott !== null &&
            kivalasztott.getDate() === nap &&
            kivalasztott.getMonth() === datum.getMonth() &&
            kivalasztott.getFullYear() === datum.getFullYear()
        );
    }

    protected maiNap(nap: number | null): boolean {
        const datum = this.honap();
        return (
            nap === this.ma.getDate() &&
            datum.getMonth() === this.ma.getMonth() &&
            datum.getFullYear() === this.ma.getFullYear()
        );
    }

    protected napiIdopontok(nap: number, honap = this.honap()): Idopont[] {
        const kulcs = this.datumKulcs(new Date(honap.getFullYear(), honap.getMonth(), nap));
        return this.idopontok().filter((idopont) => idopont.datum === kulcs && this.megfelel(idopont));
    }

    protected szabadIdopontokSzama(nap: number): number {
        if (!this.fiok.fiok() || this.szerepkor() !== 'diak' || this.betoltes() || this.hiba()) return 0;
        const napi = this.napiIdopontok(nap);
        return napi.filter((i) => foglalhato(i, this.idopontok())).length;
    }

    protected get kijeloltIdopontok(): Idopont[] {
        const datum = this.kivalasztottDatum();
        return datum ? this.napiIdopontok(datum.getDate(), datum) : [];
    }

    private betolt(): void {
        if (!this.fiok.fiok()) return;
        const kezdet = this.honap();
        const veg = new Date(kezdet.getFullYear(), kezdet.getMonth() + 1, 0);
        const tol = this.datumKulcs(kezdet);
        this.betoltes.set(true);
        this.hiba.set('');
        this.http
            .get<{ data: { szerepkor: string; idopontok: Idopont[] } }>('/api/auth/naptar', {
                params: { tol, ig: this.datumKulcs(veg) },
            })
            .subscribe({
                next: ({ data }) => {
                    if (this.datumKulcs(this.honap()) !== tol) return;
                    this.szerepkor.set(data.szerepkor);
                    this.idopontok.set(data.idopontok);
                    this.betoltes.set(false);
                },
                error: (hiba: unknown) => {
                    if (this.datumKulcs(this.honap()) !== tol) return;
                    this.idopontok.set([]);
                    this.hiba.set(fiokHibauzenet(hiba));
                    this.betoltes.set(false);
                },
            });
    }

    protected idopontFelvetele(): void {
        const datum = this.kivalasztottDatum();
        if (!datum || this.mentes()) return;
        if (!this.tantargy || !this.celok.length) {
            this.hiba.set('Válassz tantárgyat és legalább egy célt.');
            return;
        }
        this.mentes.set(true);
        this.hiba.set('');
        this.http
            .post('/api/auth/naptar/idopont', {
                datum: this.datumKulcs(datum),
                kezdete: this.kezdete,
                vege: this.vege,
                tipus: this.tipus,
                tantargy: this.tantargy,
                celok: this.celok,
            })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.mentes.set(false);
                    this.betolt();
                },
                error: (hiba: unknown) => {
                    this.mentes.set(false);
                    this.hiba.set(fiokHibauzenet(hiba));
                },
            });
    }

    protected foglalasKivalasztasa(idopont: Idopont): void {
        if (this.mentes()) return;
        this.foglalasiSiker.set(null);
        this.hiba.set('');
        if (this.szerepkor() !== 'diak' || idopont.diak_id !== null || !idopont.jovobeli) {
            this.hiba.set('Ez az időpont már nem foglalható. Válassz másikat.');
            return;
        }
        this.foglalando.set(idopont);
    }

    protected foglal(idopont: Idopont): void {
        const ellenorzott = this.foglalando();
        if (!ellenorzott || ellenorzott.id !== idopont.id) return;
        if (this.mentes()) return;
        this.mentes.set(true);
        this.hiba.set('');
        this.http
            .post('/api/auth/naptar/foglalas', { id: idopont.id })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.mentes.set(false);
                    this.foglalando.set(null);
                    this.foglalasiSiker.set(this.foglalasReszletei(ellenorzott));
                    this.betolt();
                },
                error: (hiba: unknown) => {
                    this.mentes.set(false);
                    this.foglalando.set(null);
                    if (
                        hiba instanceof HttpErrorResponse &&
                        hiba.status === 409 &&
                        hiba.error?.error === 'Ez az időpont már nem foglalható.'
                    ) {
                        this.betolt();
                        this.hiba.set('Ez az időpont már nem foglalható. Válassz másikat.');
                    } else
                        this.hiba.set(
                            (hiba instanceof HttpErrorResponse && hiba.error?.error) ||
                                'A foglalás nem sikerült.',
                        );
                },
            });
    }

    protected lemondastNyit(idopont: Idopont): void {
        this.lemondasId = idopont.id;
        this.lemondasIndok = '';
        this.hiba.set('');
        this.siker.set('');
    }

    protected lemond(): void {
        const id = this.lemondasId;
        const indok = this.lemondasIndok.trim();
        if (!id || !indok || indok.length > 1000 || this.mentes()) return;
        this.mentes.set(true);
        this.hiba.set('');
        this.http
            .post('/api/auth/naptar/lemondas', { id, indok })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.mentes.set(false);
                    this.lemondasId = null;
                    this.lemondasIndok = '';
                    this.betolt();
                    this.siker.set('Az órát lemondtad, a másik résztvevőt értesítjük.');
                },
                error: (hiba: unknown) => {
                    this.mentes.set(false);
                    this.hiba.set(fiokHibauzenet(hiba));
                },
            });
    }
}
