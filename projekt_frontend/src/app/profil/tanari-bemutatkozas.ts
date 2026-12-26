import { TanariMedia } from './tanari-media';
import { Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { TanariProfil, tantargyak, tanulasiCelok, celcsoportok } from '../kozos/tanari-profil';
import { fiokHibauzenet } from '../kozos/fiok.service';
@Component({
    selector: 'app-tanari-bemutatkozas',
    imports: [FormsModule, TanariMedia],
    styleUrl: './tanari-bemutatkozas.css',
    templateUrl: './tanari-bemutatkozas.html',
})
export class TanariBemutatkozas {
    private readonly http = inject(HttpClient);
    private readonly elem: ElementRef<HTMLElement> = inject(ElementRef);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly tantargyak = tantargyak;
    protected readonly celok = tanulasiCelok;
    protected readonly celcsoportok = celcsoportok;
    protected readonly betoltes = signal(true);
    protected readonly betoltesiHiba = signal(false);
    protected readonly mentes = signal(false);
    protected readonly hiba = signal('');
    protected readonly uzenet = signal('');
    protected profil: TanariProfil = {
        tanar_id: 0,
        megjelenitett_nev: '',
        rovid_bemutatkozas: '',
        bemutatkozas: '',
        tantargyak: [],
        tapasztalat: 0,
        oradij: 0,
        forma: 'online',
        varos: '',
        celcsoportok: [],
        modszerek: '',
        celok: [],
        publikus: false,
    };
    constructor() {
        this.http.get<{ data: TanariProfil | null }>('/api/auth/tanari-profil').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: ({ data }) => {
                if (data) this.profil = data;
                this.betoltes.set(false);
            },
            error: (e) => {
                this.hiba.set(fiokHibauzenet(e));
                this.betoltesiHiba.set(true);
                this.betoltes.set(false);
            },
        });
    }
    protected ugras(event: MouseEvent, cel: 'tanari-adatlap' | 'tanari-media' | 'tanari-oklevelek'): void {
        event.preventDefault();
        const cim = this.elem.nativeElement.querySelector<HTMLElement>('#' + cel);
        if (!cim) return;
        cim.scrollIntoView({ block: 'start' });
        cim.focus({ preventScroll: true });
    }
    protected valt(lista: string[], ertek: string, kijelolt: boolean): void {
        const hely = lista.indexOf(ertek);
        if (kijelolt && hely < 0) {
            lista.push(ertek);
        } else if (!kijelolt && hely >= 0) {
            lista.splice(hely, 1);
        }
    }
    protected ment(): void {
        if (this.mentes() || this.betoltes() || this.betoltesiHiba()) return;
        this.hiba.set('');
        this.uzenet.set('');
        this.mentes.set(true);
        this.http.put('/api/auth/tanari-profil', this.profil).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => {
                this.mentes.set(false);
                this.uzenet.set('A bemutatkozást elmentettük.');
            },
            error: (e) => {
                this.mentes.set(false);
                this.hiba.set(fiokHibauzenet(e));
            },
        });
    }
}
