import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';

interface Jelentkezes {
    fiok_id: number;
    nev: string;
    tantargyak: string[] | string;
    tapasztalat_leiras: string;
    letrehozva: string;
    dokumentumok_szama: number;
}
@Component({
    selector: 'app-admin-jelentkezesek',
    imports: [DatePipe],
    templateUrl: './admin-jelentkezesek.html',
    styleUrl: './admin-jelentkezesek.css',
})
export class AdminJelentkezesek {
    private readonly http = inject(HttpClient);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly jelentkezesek = signal<Jelentkezes[]>([]);
    protected readonly betoltes = signal(true);
    protected readonly hiba = signal('');
    protected readonly uzenet = signal('');
    protected readonly folyamatban = signal(false);
    constructor() {
        this.frissit();
    }
    protected targyak(tantargyak: string[] | string): string {
        if (Array.isArray(tantargyak)) return tantargyak.join(', ');
        try {
            const feldolgozott: unknown = JSON.parse(tantargyak);
            if (Array.isArray(feldolgozott) && feldolgozott.every((elem) => typeof elem === 'string')) {
            return feldolgozott.join(', ');
        }
            return '';
        } catch {
            return '';
        }
    }
    protected frissit(): void {
        this.betoltes.set(true);
        this.hiba.set('');
        this.http.get<{ data: Jelentkezes[] }>('/api/auth/admin/jelentkezesek').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (r) => {
                this.jelentkezesek.set(r.data);
                this.betoltes.set(false);
            },
            error: () => {
                this.hiba.set('Nem sikerült betölteni a jelentkezéseket.');
                this.betoltes.set(false);
            },
        });
    }
    protected elbiral(jelentkezes: Jelentkezes, muvelet: 'approve' | 'reject'): void {
        if (this.folyamatban()) return;
        const dontesNeve = muvelet === 'approve' ? 'jóváhagyása' : 'elutasítása';
        if (!window.confirm(`${jelentkezes.nev} jelentkezésének ${dontesNeve}?`)) return;
        this.folyamatban.set(true);
        this.hiba.set('');
        this.uzenet.set('');
        this.http.post(`/api/auth/admin/jelentkezesek/${jelentkezes.fiok_id}/dontes`, { muvelet }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => {
                this.folyamatban.set(false);
                this.uzenet.set(
                    muvelet === 'approve'
                        ? 'A jelentkezést jóváhagytad. A tanár ezután maga teheti közzé az adatlapját.'
                        : 'A jelentkezést elutasítottad.',
                );
                this.frissit();
            },
            error: () => {
                this.folyamatban.set(false);
                this.hiba.set('Nem sikerült rögzíteni a döntést. Frissítsd a listát, és próbáld újra.');
            },
        });
    }
}
