import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, of, shareReplay, tap, throwError } from 'rxjs';

export interface Fiok {
    id: number;
    nev: string;
    email: string;
    szerepkor?: 'diak' | 'tanar' | null;
    jelentkezes_allapot?: 'pending' | 'approved' | 'rejected' | null;
    admin?: boolean;
}

export interface RegisztraciosAdatok {
    nev: string;
    email: string;
    jelszo: string;
    szerepkor: string;
    tantargy: string[];
    tanulasi_cel?: string[];
    tapasztalat_leiras?: string;
    igazolvany?: File;
    vegzettseg?: File;
}

@Injectable({ providedIn: 'root' })
export class FiokService {
    private readonly http = inject(HttpClient);
    private readonly api = '/api/auth';
    private readonly aktualisFiok = signal<Fiok | null>(null);
    private fiokMegvaltozott = false;
    readonly fiok = this.aktualisFiok.asReadonly();
    private readonly kezdoAllapot = this.http.get<{ data: Fiok }>(`${this.api}/profil`).pipe(
        tap(({ data }) => {
            if (!this.fiokMegvaltozott) this.aktualisFiok.set(data);
        }),
        catchError((hiba: HttpErrorResponse) => {
            if (hiba.status === 401) return of(null);
            return throwError(() => hiba);
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
    );

    allapotBetoltese() {
        return this.kezdoAllapot;
    }

    regisztracio(adatok: RegisztraciosAdatok) {
        if (adatok.szerepkor === 'tanar') {
            const form = new FormData();
            for (const mezo of ['nev', 'email', 'jelszo', 'szerepkor', 'tapasztalat_leiras'] as const) {
                form.append(mezo, adatok[mezo] ?? '');
            }
            form.append('tantargy', JSON.stringify(adatok.tantargy));
            if (adatok.igazolvany) form.append('igazolvany', adatok.igazolvany);
            if (adatok.vegzettseg) form.append('vegzettseg', adatok.vegzettseg);
            return this.http.post<{ data: Fiok }>(`${this.api}/regisztracio`, form);
        }
        return this.http.post<{ data: Fiok }>(`${this.api}/regisztracio`, adatok);
    }

    bejelentkezes(email: string, jelszo: string) {
        return this.http.post<{ data: Fiok }>(`${this.api}/bejelentkezes`, { email, jelszo }).pipe(
            tap(({ data }) => {
                this.fiokMegvaltozott = true;
                this.aktualisFiok.set(data);
            }),
        );
    }

    profil() {
        return this.http.get<{ data: Fiok }>(`${this.api}/profil`).pipe(
            tap(({ data }) => {
                this.fiokMegvaltozott = true;
                this.aktualisFiok.set(data);
            }),
            catchError((hiba: HttpErrorResponse) => {
                if (hiba.status === 401) {
                    this.fiokMegvaltozott = true;
                    this.aktualisFiok.set(null);
                }
                return throwError(() => hiba);
            }),
        );
    }

    kijelentkezes() {
        return this.http.post<void>(`${this.api}/kijelentkezes`, {}).pipe(
            tap(() => {
                this.fiokMegvaltozott = true;
                this.aktualisFiok.set(null);
            }),
        );
    }
}

export function fiokHibauzenet(hiba: unknown): string {
    if (hiba instanceof HttpErrorResponse && typeof hiba.error?.error === 'string') {
        return hiba.error.error;
    }
    return 'A művelet most nem sikerült. Próbáld újra.';
}
