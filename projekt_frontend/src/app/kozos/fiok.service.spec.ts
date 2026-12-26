import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FiokService } from './fiok.service';

describe('Fiók állapota', () => {
    it('a későn érkező kezdeti profil nem írja felül az új bejelentkezést', () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        const fiok = TestBed.inject(FiokService);
        const http = TestBed.inject(HttpTestingController);
        fiok.allapotBetoltese().subscribe();
        const kezdetiProfil = http.expectOne('/api/auth/profil');
        const ujFiok = { id: 2, nev: 'Második', email: 'masodik@example.invalid' };
        fiok.bejelentkezes(ujFiok.email, 'teszt-jelszo').subscribe();
        http.expectOne('/api/auth/bejelentkezes').flush({ data: ujFiok });
        kezdetiProfil.flush({ data: { id: 1, nev: 'Első', email: 'elso@example.invalid' } });
        expect(fiok.fiok()).toEqual(ujFiok);
        http.verify();
    });
    it('a későn érkező kezdeti profil kijelentkezés után sem léptet vissza', () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        const fiok = TestBed.inject(FiokService);
        const http = TestBed.inject(HttpTestingController);
        fiok.allapotBetoltese().subscribe();
        const kezdetiProfil = http.expectOne('/api/auth/profil');
        fiok.kijelentkezes().subscribe();
        http.expectOne('/api/auth/kijelentkezes').flush(null);
        kezdetiProfil.flush({ data: { id: 1, nev: 'Első', email: 'elso@example.invalid' } });
        expect(fiok.fiok()).toBeNull();
        http.verify();
    });
    it('egy kezdeti kérést oszt meg, majd követi a ki- és bejelentkezést', () => {
        TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
        const fiok = TestBed.inject(FiokService);
        const http = TestBed.inject(HttpTestingController);
        let valaszok = 0;
        fiok.allapotBetoltese().subscribe(() => valaszok++);
        fiok.allapotBetoltese().subscribe(() => valaszok++);
        const elso = { id: 1, nev: 'Első', email: 'elso@example.invalid' };
        http.expectOne('/api/auth/profil').flush({ data: elso });
        expect(valaszok).toBe(2);
        expect(fiok.fiok()).toEqual(elso);
        fiok.kijelentkezes().subscribe();
        http.expectOne('/api/auth/kijelentkezes').flush(null);
        expect(fiok.fiok()).toBeNull();
        const masodik = { id: 2, nev: 'Második', email: 'masodik@example.invalid' };
        fiok.bejelentkezes(masodik.email, 'teszt-jelszo').subscribe();
        http.expectOne('/api/auth/bejelentkezes').flush({ data: masodik });
        expect(fiok.fiok()).toEqual(masodik);
        http.verify();
    });
});
