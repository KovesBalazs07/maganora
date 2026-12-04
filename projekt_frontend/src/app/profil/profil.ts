import { TanariBemutatkozas } from './tanari-bemutatkozas';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Fiok, FiokService, fiokHibauzenet } from '../fiok.service';
import { tantargyak, tanulasiCelok, megnevezes } from '../idopont-opciok';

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
  protected igazolvany: File | null = null;
  protected vegzettseg: File | null = null;
  protected dokumentumUzenet = signal('');
  protected dokumentumKuldes = signal(false);
  protected dokumentumValasztas(tipus: 'igazolvany' | 'vegzettseg', event: Event): void {
    this[tipus] = (event.target as HTMLInputElement).files?.[0] ?? null;
  }
  protected dokumentumokFeltoltese(): void {
    if (!this.igazolvany || !this.vegzettseg || this.dokumentumKuldes()) { this.dokumentumUzenet.set('Válaszd ki mindkét dokumentumot.'); return; }
    const form = new FormData();
    form.append('igazolvany', this.igazolvany);
    form.append('vegzettseg', this.vegzettseg);
    this.dokumentumKuldes.set(true);
    this.http.post('/api/auth/jelentkezes/dokumentumok', form).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.dokumentumKuldes.set(false))).subscribe({
      next: () => this.dokumentumUzenet.set('A dokumentumokat feltöltötted.'),
      error: (e: unknown) => this.dokumentumUzenet.set(fiokHibauzenet(e)),
    });
  }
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
    this.celok = kijelolve ? [...this.celok, cel] : this.celok.filter(ertek => ertek !== cel);
  }

  ngOnInit(): void {
    this.fiok.profil().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.betoltes.set(false)),
    ).subscribe({
      next: ({ data }) => {
        this.profil.set(data);
        if (data.szerepkor === 'tanar') this.idopontokBetoltese();
      },
      error: (hiba: unknown) => {
        this.bejelentkezesSzukseges.set(hiba instanceof HttpErrorResponse && hiba.status === 401);
        this.hiba.set(fiokHibauzenet(hiba));
      },
    });
  }

  protected idopontokBetoltese(): void {
    this.idopontBetoltes.set(true);
    this.idopontHiba.set('');
    this.http.get<{ data: { idopontok: TanariIdopont[] } }>('/api/auth/naptar').pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.idopontBetoltes.set(false)),
    ).subscribe({
      next: ({ data }) => this.idopontok.set(data.idopontok),
      error: (hiba: unknown) => this.idopontHiba.set(fiokHibauzenet(hiba)),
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
    this.http.post('/api/auth/naptar/idopont', {
      datum: this.datum, kezdete: this.kezdete, vege: this.vege, tipus: this.tipus, tantargy: this.tantargy, celok: this.celok,
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.idopontMentes.set(false)),
    ).subscribe({
      next: () => {
        this.uzenet.set('Az időpontot hozzáadtuk a naptárhoz.');
        this.idopontokBetoltese();
      },
      error: (hiba: unknown) => this.idopontHiba.set(fiokHibauzenet(hiba)),
    });
  }

  protected kijelentkezes(): void {
    if (this.kijelentkezesFolyamatban()) return;
    this.hiba.set('');
    this.kijelentkezesFolyamatban.set(true);
    this.fiok.kijelentkezes().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.kijelentkezesFolyamatban.set(false)),
    ).subscribe({
      next: () => {
        this.profil.set(null);
        void this.router.navigate(['/bejelentkezes']);
      },
      error: (hiba: unknown) => this.hiba.set(fiokHibauzenet(hiba)),
    });
  }
}
