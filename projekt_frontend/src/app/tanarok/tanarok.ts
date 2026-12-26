import { Component, DestroyRef, ElementRef, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
    TanariProfil,
    Media,
    tantargyak,
    tanulasiCelok,
    celcsoportok,
    listaNevek,
    formaNeve,
    oradijSzoveg,
} from '../kozos/tanari-profil';

@Component({
    selector: 'app-tanarok',
    imports: [FormsModule, RouterLink],
    templateUrl: './tanarok.html',
    styleUrls: ['./tanarok.css', './nyilvanos-profil.css'],
})
export class Tanarok implements OnDestroy {
    private readonly http = inject(HttpClient);
    private readonly route = inject(ActivatedRoute);
    private readonly destroyRef = inject(DestroyRef);

    protected readonly profilkepFelirat = ' profilképe';
    protected readonly tantargyak = tantargyak;
    protected readonly tanulasiCelok = tanulasiCelok;
    protected readonly celcsoportok = celcsoportok;
    protected readonly listaNevek = listaNevek;
    protected readonly formaNeve = formaNeve;
    protected readonly oradijSzoveg = oradijSzoveg;
    protected readonly media = signal<Media[]>([]);
    protected readonly mediaHiba = signal(false);
    protected kivalasztottOklevel: Media | null = null;
    protected oklevelNagyitva = false;
    protected oklevelKepHiba = false;
    @ViewChild('oklevelDialog') private oklevelDialog?: ElementRef<HTMLDialogElement>;
    private oklevelNyito: HTMLElement | null = null;
    private korabbiOverflow: { body: string; html: string } | null = null;
    protected readonly profilok = signal<TanariProfil[]>([]);
    protected readonly adatlap = signal<TanariProfil | null>(null);

    protected readonly betoltes = signal(true);
    protected readonly hiba = signal('');
    protected reszletek = false;

    protected readonly nev = signal('');
    protected readonly tantargy = signal('');
    protected readonly maxAr = signal<number | null>(null);

    constructor() {
        this.route.paramMap
            .pipe(
                tap((params) => {
                    const id = params.get('id');

                    this.media.set([]);
                    this.mediaHiba.set(false);
                    this.reszletek = id !== null;
                    this.betoltes.set(true);
                    this.hiba.set('');
                    this.adatlap.set(null);
                }),
                switchMap((params) => {
                    const id = params.get('id');

                    if (id === null) {
                        return this.http.get<{ data: TanariProfil[] }>('/api/tanarok').pipe(
                            map(({ data }) => ({ tipus: 'lista' as const, data })),
                            catchError(() => of({ tipus: 'hiba' as const })),
                        );
                    }

                    if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) {
                        return of({ tipus: 'hiba' as const });
                    }

                    return this.http.get<{ data: TanariProfil }>(
                        '/api/tanarok/' + encodeURIComponent(id),
                    ).pipe(
                        tap(({ data }) => this.adatlap.set(data)),
                        switchMap(({ data }) =>
                            this.http.get<{ data: Media[] }>(
                                `/api/tanarok/${data.tanar_id}/media`,
                            ).pipe(
                                map((media) => ({
                                    tipus: 'adatlap' as const,
                                    adatlap: data,
                                    media: media.data,
                                    mediaHiba: false,
                                })),
                                catchError(() =>
                                    of({
                                        tipus: 'adatlap' as const,
                                        adatlap: data,
                                        media: [] as Media[],
                                        mediaHiba: true,
                                    }),
                                ),
                            ),
                        ),
                        catchError(() => of({ tipus: 'hiba' as const })),
                    );
                }),
                takeUntilDestroyed(this.destroyRef),
            )
            .subscribe((eredmeny) => {
                if (eredmeny.tipus === 'lista') {
                    this.profilok.set(eredmeny.data);
                } else if (eredmeny.tipus === 'adatlap') {
                    this.adatlap.set(eredmeny.adatlap);
                    this.media.set(eredmeny.media);
                    this.mediaHiba.set(eredmeny.mediaHiba);
                } else {
                    this.hiba.set(
                        this.reszletek
                            ? 'Az adatlap nem található vagy nem nyilvános.'
                            : 'Nem sikerült betölteni a tanárokat.',
                    );
                }

                this.betoltes.set(false);
            });
    }
    protected tanarokBetoltese(): void {
        this.betoltes.set(true);
        this.hiba.set('');
        this.http.get<{ data: TanariProfil[] }>('/api/tanarok').subscribe({
            next: ({ data }) => {
                this.profilok.set(data);
                this.betoltes.set(false);
            },
            error: () => {
                this.hiba.set('Nem sikerült betölteni a tanárokat.');
                this.betoltes.set(false);
            },
        });
    }
    protected readonly vanSzuro = computed(() =>
        !!(this.nev().trim() || this.tantargy() || this.maxAr() != null)
    );

    protected szurokTorlese(): void {
    this.nev.set('');
    this.tantargy.set('');
    this.maxAr.set(null);
}

    protected okleveletNyit(oklevel: Media, event: MouseEvent): void {
        const dialog = this.oklevelDialog?.nativeElement;
        if (!dialog || dialog.open) return;
        this.oklevelNyito = event.currentTarget as HTMLElement;
        this.kivalasztottOklevel = oklevel;
        this.oklevelNagyitva = false;
        this.oklevelKepHiba = false;
        this.korabbiOverflow = {
            body: document.body.style.overflow,
            html: document.documentElement.style.overflow,
        };
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';
        dialog.showModal();
        dialog.querySelector<HTMLButtonElement>('.oklevel-bezaras')?.focus();
    }
    protected okleveletBezar(): void {
        this.oklevelDialog?.nativeElement.close();
    }
    protected oklevelKepHibas(): void {
        if (document.activeElement?.classList.contains('oklevel-kepkeret'))
            this.oklevelDialog?.nativeElement.querySelector<HTMLButtonElement>('.oklevel-bezaras')?.focus();
        this.oklevelKepHiba = true;
    }
    protected oklevelBezarva(): void {
        if (this.korabbiOverflow) {
            document.body.style.overflow = this.korabbiOverflow.body;
            document.documentElement.style.overflow = this.korabbiOverflow.html;
            this.korabbiOverflow = null;
        }
        this.kivalasztottOklevel = null;
        this.oklevelNyito?.focus();
        this.oklevelNyito = null;
    }
    protected oklevelTab(event: KeyboardEvent): void {
        if (event.key !== 'Tab') return;
        const dialog = this.oklevelDialog?.nativeElement;
        const elemek = Array.from(
            dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]') ?? [],
        );
        if (!elemek.length) return;
        const elso = elemek[0],
            utolso = elemek[elemek.length - 1];
        if (event.shiftKey && document.activeElement === elso) {
            event.preventDefault();
            utolso.focus();
        } else if (!event.shiftKey && document.activeElement === utolso) {
            event.preventDefault();
            elso.focus();
        }
    }
    ngOnDestroy(): void {
        if (this.korabbiOverflow) this.oklevelBezarva();
    }
    protected get video(): Media | undefined { return this.media().find((m) => m.tipus === 'video'); }
    protected get oklevelek(): Media[] { return this.media().filter((m) => m.tipus === 'oklevel'); }
    protected mediaUrl(id: number): string {
        return '/api/media/' + id;
    }

    protected readonly talalatok = computed(() => {
        const nev = this.nev().trim().toLocaleLowerCase('hu');
        const tantargy = this.tantargy();
        const maxAr = this.maxAr();

        return this.profilok().filter((tanar) => {
            if (!tanar.megjelenitett_nev.toLocaleLowerCase('hu').includes(nev)) {
                return false;
            }

            if (tantargy && !tanar.tantargyak.includes(tantargy)) {
                return false;
            }

            if (maxAr != null && tanar.oradij > maxAr) {
                return false;
            }

            return true;
        });
    });
    protected kezdoBetuk(nev: string): string {
        return nev
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((s) => s.charAt(0).toLocaleUpperCase('hu'))
            .join('');
    }
}
