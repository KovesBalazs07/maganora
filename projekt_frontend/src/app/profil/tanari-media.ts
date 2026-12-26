import { Component, DestroyRef, OnDestroy, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { fiokHibauzenet } from '../kozos/fiok.service';
import { Media } from '../kozos/tanari-profil';
@Component({
    selector: 'app-tanari-media',
    imports: [FormsModule],
    styleUrl: './tanari-media.css',
    templateUrl: './tanari-media.html',
})
export class TanariMedia implements OnDestroy {
    private readonly http = inject(HttpClient);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly lista = signal<Media[]>([]);
    protected readonly betoltes = signal(true);
    protected readonly elfoglalt = signal(false);
    protected readonly hiba = signal('');
    protected readonly uzenet = signal('');
    protected readonly folyamat = signal<number | null>(null);
    protected readonly kep = computed(() => this.lista().find((m) => m.tipus === 'profilkep'));
    protected readonly video = computed(() => this.lista().find((m) => m.tipus === 'video'));
    protected readonly oklevelek = computed(() => this.lista().filter((m) => m.tipus === 'oklevel'));
    protected kepFajl: File | null = null;
    protected videoFajl: File | null = null;
    protected oklevelFajl: File | null = null;
    protected kepElonezet = '';
    protected oklevelElonezet = '';
    protected ujCim = '';
    protected ujLeiras = '';
    protected engedely = false;
    constructor() {
        this.betolt();
    }
    protected url(id: number): string {
        return '/api/auth/media/' + id;
    }
    private betolt(): void {
        this.http
            .get<{ data: Media[] }>('/api/auth/media')
            .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.betoltes.set(false)))
            .subscribe({
                next: (r) => {
                    this.lista.set(r.data);
                },
                error: (e) => {
                    this.hiba.set(fiokHibauzenet(e));
                },
            });
    }
    protected valaszt(event: Event, tipus: 'profilkep' | 'video' | 'oklevel'): void {
        const file = (event.target as HTMLInputElement).files?.[0] || null;
        this.hiba.set('');
        if (tipus === 'profilkep') {
            if (this.kepElonezet) URL.revokeObjectURL(this.kepElonezet);
            this.kepFajl = file;
            this.kepElonezet = file ? URL.createObjectURL(file) : '';
        } else if (tipus === 'video') this.videoFajl = file;
        else {
            if (this.oklevelElonezet) URL.revokeObjectURL(this.oklevelElonezet);
            this.oklevelFajl = file;
            this.oklevelElonezet = file ? URL.createObjectURL(file) : '';
        }
    }
    protected feltolt(tipus: 'profilkep' | 'video' | 'oklevel'): void {
        let fajl = this.oklevelFajl;
        let limit = 10;
        if (tipus === 'profilkep') {
            fajl = this.kepFajl;
            limit = 5;
        } else if (tipus === 'video') {
            fajl = this.videoFajl;
            limit = 100;
        }
        if (!fajl || this.elfoglalt()) return;
        if (fajl.size > limit * 1024 * 1024) {
            this.hiba.set('A fájl meghaladja a megengedett méretet.');
            return;
        }
        const adat = new FormData();
        adat.append('fajl', fajl);
        if (tipus === 'oklevel') {
            adat.append('cim', this.ujCim);
            adat.append('leiras', this.ujLeiras);
            adat.append('jovahagyas', String(this.engedely));
        }
        this.hiba.set('');
        this.uzenet.set('');
        this.elfoglalt.set(true);
        this.folyamat.set(0);
        this.http
            .post('/api/auth/media/' + tipus, adat, { observe: 'events', reportProgress: true })
            .pipe(takeUntilDestroyed(this.destroyRef),
                finalize(() => {
                    this.elfoglalt.set(false);
                    this.folyamat.set(null);
                }),
            )
            .subscribe({
                next: (e) => {
                    if (e.type === HttpEventType.UploadProgress && e.total)
                        this.folyamat.set(Math.round((e.loaded / e.total) * 100));
                    if (e.type === HttpEventType.Response) {
                        this.uzenet.set('A fájlt feltöltöttük.');
                        if (tipus === 'oklevel') {
                            this.ujCim = '';
                            this.ujLeiras = '';
                            this.engedely = false;
                            this.oklevelFajl = null;
                            if (this.oklevelElonezet) URL.revokeObjectURL(this.oklevelElonezet);
                            this.oklevelElonezet = '';
                        }
                        if (tipus === 'profilkep') {
                            this.kepFajl = null;
                            if (this.kepElonezet) URL.revokeObjectURL(this.kepElonezet);
                            this.kepElonezet = '';
                        }
                        if (tipus === 'video') this.videoFajl = null;
                        this.betolt();
                    }
                },
                error: (e) => {
                    this.hiba.set(fiokHibauzenet(e));
                },
            });
    }
    protected torles(m: Media): void {
        if (this.elfoglalt()) return;
        if (!window.confirm('Biztosan véglegesen törlöd ezt a fájlt?')) return;
        this.hiba.set('');
        this.uzenet.set('');
        this.elfoglalt.set(true);
        this.http
            .delete(this.url(m.id))
            .pipe(takeUntilDestroyed(this.destroyRef),finalize(() => this.elfoglalt.set(false)))
            .subscribe({
                next: () => {
                    this.uzenet.set('A fájlt töröltük.');
                    this.betolt();
                },
                error: (e) => {
                    this.hiba.set(fiokHibauzenet(e));
                },
            });
    }
    protected frissit(m: Media): void {
        if (this.elfoglalt()) return;
        this.hiba.set('');
        this.uzenet.set('');
        this.elfoglalt.set(true);
        this.http
            .put(this.url(m.id), { cim: m.cim, leiras: m.leiras, sorrend: Number(m.sorrend) })
            .pipe(takeUntilDestroyed(this.destroyRef),finalize(() => this.elfoglalt.set(false)))
            .subscribe({
                next: () => {
                    this.uzenet.set('Az adatokat elmentettük.');
                    this.betolt();
                },
                error: (e) => {
                    this.hiba.set(fiokHibauzenet(e));
                },
            });
    }
    ngOnDestroy(): void {
        if (this.kepElonezet) URL.revokeObjectURL(this.kepElonezet);
        if (this.oklevelElonezet) URL.revokeObjectURL(this.oklevelElonezet);
    }
}
