import { TanariBemutatkozas } from './tanari-bemutatkozas';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Fiok, FiokService, fiokHibauzenet } from '../kozos/fiok.service';
import { tantargyak, tanulasiCelok, megnevezes } from '../kozos/idopont-opciok';

interface TanariIdopont {
    id: number;
    datum: string;
    kezdete: string;
    vege: string;
    tipus: string;
    diak_nev: string | null;
    tantargy: string | null;
    celok: string[];
}

@Component({
    imports: [FormsModule, RouterLink, TanariBemutatkozas],
    selector: 'app-profil',
    templateUrl: './profil.html',
    styleUrl: './profil.css',
})
export class Profil implements OnInit {
    private readonly fiok = inject(FiokService);
    private readonly http = inject(HttpClient);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly profil = signal<Fiok | null>(null);
    protected readonly betoltes = signal(true);
    protected readonly kijelentkezesFolyamatban = signal(false);
    protected readonly bejelentkezesSzukseges = signal(false);
    protected readonly hiba = signal('');
    protected readonly idopontHiba = signal('');
    protected readonly uzenet = signal('');
    protected readonly idopontBetoltes = signal(false);
    protected readonly idopontMentes = signal(false);
    protected readonly idopontok = signal<TanariIdopont[]>([]);
    protected datum = '';
    protected kezdete = '09:00';
    protected vege = '10:00';
    protected tipus = 'online';
    protected tantargy = '';
    protected celok: string[] = [];
    protected readonly tantargyak = tantargyak;
    protected readonly tanulasiCelok = tanulasiCelok;
    protected readonly megnevezes = megnevezes;

    protected celValt(cel: string, kijelolve: boolean): void {
        this.celok = kijelolve
            ? this.celok.includes(cel)
                ? this.celok
                : [...this.celok, cel]
            : this.celok.filter((ertek) => ertek !== cel);
    }
    protected celValtEsemeny(cel: string, event: Event): void {
        const checkbox = event.target as HTMLInputElement;
        this.celValt(cel, checkbox.checked);
    }

    ngOnInit(): void {
        this.fiok
            .profil()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: ({ data }) => {
                    this.betoltes.set(false);
                    this.profil.set(data);
                    if (data.szerepkor === 'tanar') this.idopontokBetoltese();
                },
                error: (hiba: unknown) => {
                    this.betoltes.set(false);
                    this.bejelentkezesSzukseges.set(hiba instanceof HttpErrorResponse && hiba.status === 401);
                    this.hiba.set(fiokHibauzenet(hiba));
                },
            });
    }

    protected idopontokBetoltese(): void {
        this.idopontBetoltes.set(true);
        this.idopontHiba.set('');
        this.http
            .get<{ data: { idopontok: TanariIdopont[] } }>('/api/auth/naptar')
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: ({ data }) => {
                    this.idopontok.set(data.idopontok);
                    this.idopontBetoltes.set(false);
                },
                error: (hiba: unknown) => {
                    this.idopontHiba.set(fiokHibauzenet(hiba));
                    this.idopontBetoltes.set(false);
                },
            });
    }

    protected idopontFelvetele(): void {
        if (this.idopontMentes()) return;
        if (!this.datum || !this.kezdete || !this.vege || this.kezdete >= this.vege) {
            this.idopontHiba.set('Adj meg egy dátumot és a kezdésnél későbbi befejezést.');
            return;
        }
        if (!this.tantargy || !this.celok.length) {
            this.idopontHiba.set('Válassz tantárgyat és legalább egy célt.');
            return;
        }
        this.idopontHiba.set('');
        this.uzenet.set('');
        this.idopontMentes.set(true);
        this.http
            .post('/api/auth/naptar/idopont', {
                datum: this.datum,
                kezdete: this.kezdete,
                vege: this.vege,
                tipus: this.tipus,
                tantargy: this.tantargy,
                celok: this.celok,
            })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.idopontMentes.set(false);
                    this.uzenet.set('Az időpontot hozzáadtuk a naptárhoz.');
                    this.idopontokBetoltese();
                },
                error: (hiba: unknown) => {
                    this.idopontMentes.set(false);
                    this.idopontHiba.set(fiokHibauzenet(hiba));
                },
            });
    }

    protected kijelentkezes(): void {
        if (this.kijelentkezesFolyamatban()) return;
        this.hiba.set('');
        this.kijelentkezesFolyamatban.set(true);
        this.fiok
            .kijelentkezes()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.kijelentkezesFolyamatban.set(false);
                    this.profil.set(null);
                    void this.router.navigate(['/bejelentkezes']);
                },
                error: (hiba: unknown) => {
                    this.kijelentkezesFolyamatban.set(false);
                    this.hiba.set(fiokHibauzenet(hiba));
                },
            });
    }
}
