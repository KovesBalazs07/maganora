import { HttpClient } from '@angular/common/http';
import { AfterViewChecked, Component, DestroyRef, ElementRef, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FiokService, fiokHibauzenet } from '../kozos/fiok.service';

interface Beszelgetes {
    id: number;
    partner_nev: string;
    utolso_uzenet: string | null;
}
interface Uzenet {
    id: number;
    kuldo_fiok_id: number;
    szoveg: string;
    elkuldve: string;
}

@Component({
    selector: 'app-chat',
    imports: [FormsModule, RouterLink],
    templateUrl: './chat.html',
    styleUrl: './chat.css',
})
export class Chat implements OnDestroy, AfterViewChecked {
    private readonly http = inject(HttpClient);
    private readonly route = inject(ActivatedRoute);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly fiok = inject(FiokService);
    protected readonly beszelgetesek = signal<Beszelgetes[]>([]);
    protected readonly uzenetek = signal<Uzenet[]>([]);
    protected readonly aktiv = signal<number | null>(null);
    protected readonly mobilChatNyitva = signal(false);
    protected readonly betoltes = signal(true);
    protected readonly kuldes = signal(false);
    protected readonly hiba = signal('');
    protected szoveg = '';
    private readonly elem: ElementRef<HTMLElement> = inject(ElementRef);
    private readonly piszkozatok = new Map<number, string>();
    private fokusz: 'chat' | 'lista' | null = null;
    private ido?: ReturnType<typeof setInterval>;
    @ViewChild('uzenetLista') private uzenetLista?: ElementRef<HTMLElement>;
    private utolsoMegjelenitettId = 0;

    constructor() {
        this.fiok.profil().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: ({ data }) => {
                const tanarId = Number(this.route.snapshot.queryParamMap.get('tanar'));
                if (Number.isSafeInteger(tanarId) && tanarId > 0 && data.szerepkor === 'diak') {
                    this.http
                        .post<{ data: { id: number } }>('/api/auth/beszelgetesek', { tanar_id: tanarId })
                        .pipe(takeUntilDestroyed(this.destroyRef))
                        .subscribe({
                            next: ({ data: eredmeny }) => {
                                this.aktiv.set(eredmeny.id);
                                this.mobilChatNyitva.set(true);
                                this.fokusz = 'chat';
                                this.frissit();
                                this.betoltes.set(false);
                            },
                            error: (hiba) => {
                                this.hiba.set(fiokHibauzenet(hiba));
                                this.frissit();
                                this.betoltes.set(false);
                            },
                        });
                } else {
                    this.frissit();
                    this.betoltes.set(false);
                }
                this.ido = setInterval(() => this.frissit(), 5000);
            },
            error: () => {
                this.betoltes.set(false);
            },
        });
    }

    protected aktivPartnerNeve(): string {
        return this.beszelgetesek().find((b) => b.id === this.aktiv())?.partner_nev || 'Beszélgetés';
    }
    protected valaszt(id: number): void {
        const elozo = this.aktiv();
        if (elozo !== null) this.piszkozatok.set(elozo, this.szoveg);
        this.szoveg = this.piszkozatok.get(id) ?? '';
        this.aktiv.set(id);
        this.mobilChatNyitva.set(true);
        this.fokusz = 'chat';
        this.uzenetek.set([]);
        this.utolsoMegjelenitettId = 0;
        this.uzenetekBetoltese(id);
    }
    protected vissza(): void {
        this.mobilChatNyitva.set(false);
        this.fokusz = 'lista';
    }
    private frissit(): void {
        this.http
            .get<{ data: Beszelgetes[] }>('/api/auth/beszelgetesek')
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
            next: ({ data }) => {
                this.beszelgetesek.set(data);
            },
            error: (hiba) => this.hiba.set(fiokHibauzenet(hiba)),
        });
        const id = this.aktiv();
        if (id !== null) this.uzenetekBetoltese(id);
    }
    private uzenetekBetoltese(id: number): void {
        this.http
            .get<{ data: Uzenet[] }>(`/api/auth/beszelgetesek/${id}/uzenetek`)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
            next: ({ data }) => {
                if (this.aktiv() === id) this.uzenetek.set(data);
            },
            error: (hiba) => this.hiba.set(fiokHibauzenet(hiba)),
        });
    }
    protected kuld(): void {
        const id = this.aktiv();
        const szoveg = this.szoveg.trim();
        if (!id || !szoveg || this.kuldes()) return;
        this.kuldes.set(true);
        this.hiba.set('');
        this.http
            .post(`/api/auth/beszelgetesek/${id}/uzenetek`, { szoveg })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
            next: () => {
                this.kuldes.set(false);
                if (this.aktiv() === id && this.szoveg.trim() === szoveg) this.szoveg = '';
                else if (this.piszkozatok.get(id)?.trim() === szoveg) this.piszkozatok.delete(id);
                this.frissit();
            },
            error: (hiba) => {
                this.kuldes.set(false);
                this.hiba.set(fiokHibauzenet(hiba));
            },
        });
    }
    ngAfterViewChecked(): void {
        if (this.fokusz && window.matchMedia?.('(max-width: 700px)').matches) {
            const cel =
                this.fokusz === 'chat'
                    ? this.elem.nativeElement.querySelector<HTMLElement>('.mobil-chat-fejlec h2')
                    : this.elem.nativeElement.querySelector<HTMLElement>(
                          `.beszelgetes[data-beszelgetes-id="${this.aktiv()}"]`,
                      );
            if (cel) {
                this.fokusz = null;
                cel.focus();
            }
        } else {
            this.fokusz = null;
        }
        const utolsoId = this.uzenetek().at(-1)?.id ?? 0;
        if (utolsoId && utolsoId !== this.utolsoMegjelenitettId && this.uzenetLista) {
            const lista = this.uzenetLista.nativeElement;
            lista.scrollTop = lista.scrollHeight;
            this.utolsoMegjelenitettId = utolsoId;
        }
    }
    ngOnDestroy(): void {
        if (this.ido) clearInterval(this.ido);
    }
}
