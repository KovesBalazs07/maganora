import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, switchMap, timer } from 'rxjs';
import { FiokService, fiokHibauzenet } from '../kozos/fiok.service';

interface Ertesites {
    id: number;
    kuldo_nev: string;
    datum: string;
    kezdete: string;
    vege: string;
    indok: string;
}

@Component({ selector: 'app-ertesitesek', templateUrl: './ertesitesek.html', styleUrl: './ertesitesek.css' })
export class Ertesitesek {
    private readonly http = inject(HttpClient);
    private readonly fiok = inject(FiokService);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly ertesitesek = signal<Ertesites[]>([]);
    protected readonly hiba = signal('');

    constructor() {
        effect((onCleanup) => {
            const fiok = this.fiok.fiok();
            this.ertesitesek.set([]);
            this.hiba.set('');
            if (!fiok) return;
            const figyelo = timer(0, 10000)
                .pipe(
                    switchMap(() =>
                        this.http.get<{ data: Ertesites[] }>('/api/auth/ertesitesek').pipe(
                            catchError(() => {
                                this.hiba.set('Az értesítéseket most nem sikerült betölteni.');
                                return EMPTY;
                            }),
                        ),
                    ),
                )
                .subscribe(({ data }) => {
                    this.ertesitesek.set(data);
                    this.hiba.set('');
                });
            onCleanup(() => figyelo.unsubscribe());
        });
    }

    protected tudomasul(id: number): void {
        this.http.post(`/api/auth/ertesitesek/${id}/olvasva`, {}).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => this.ertesitesek.update((lista) => lista.filter((item) => item.id !== id)),
            error: (hiba) => this.hiba.set(fiokHibauzenet(hiba)),
        });
    }
}
