import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { FiokService } from '../kozos/fiok.service';
import { Regisztracio } from './regisztracio';

describe('Regisztracio', () => {
    let component: Regisztracio;
    let fixture: ComponentFixture<Regisztracio>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Regisztracio],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();

        fixture = TestBed.createComponent(Regisztracio);
        component = fixture.componentInstance;
        await fixture.whenStable();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('signs the new user in and returns to the home page', async () => {
        const page: HTMLElement = fixture.nativeElement;
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        for (const [id, value] of [
            ['regisztracio-nev', 'Teszt Diák'],
            ['regisztracio-email', 'teszt@example.com'],
            ['regisztracio-jelszo', 'teszt-jelszo'],
        ]) {
            const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
            input.value = value;
            input.dispatchEvent(new Event('input'));
        }
        const szerepkor = page.querySelector<HTMLSelectElement>('#szerepkor')!;
        szerepkor.value = 'diak';
        szerepkor.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        for (const index of [0, 1, 10]) {
            const checkbox = page.querySelectorAll<HTMLInputElement>('.tobbvalaszto input')[index];
            checkbox.checked = true;
            checkbox.dispatchEvent(new Event('change'));
        }
        page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        const http = TestBed.inject(HttpTestingController);
        const data = { id: 1, nev: 'Teszt Diák', email: 'teszt@example.com' };
        const registration = http.expectOne('/api/auth/regisztracio');
        expect(registration.request.body).toEqual({
            nev: 'Teszt Diák',
            email: 'teszt@example.com',
            jelszo: 'teszt-jelszo',
            szerepkor: 'diak',
            tantargy: ['matematika', 'fizika'],
            tanulasi_cel: ['felveteli'],
        });
        registration.flush({ data });
        await Promise.resolve();
        const login = http.expectOne('/api/auth/bejelentkezes');
        expect(login.request.body).toEqual({ email: 'teszt@example.com', jelszo: 'teszt-jelszo' });
        login.flush({ data });
        await Promise.resolve();
        expect(TestBed.inject(FiokService).fiok()).toEqual(data);
        expect(navigate).toHaveBeenCalledWith(['/fooldal']);
        http.verify();
    });
    it('tanári jelentkezéshez tapasztalatot és dokumentumokat kér', async () => {
        const page: HTMLElement = fixture.nativeElement;
        for (const [id, value] of [
            ['regisztracio-nev', 'Minta Tanár'],
            ['regisztracio-email', 'tanar@example.invalid'],
            ['regisztracio-jelszo', 'teszt-jelszo'],
        ]) {
            const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
            input.value = value;
            input.dispatchEvent(new Event('input'));
        }
        const role = page.querySelector<HTMLSelectElement>('#szerepkor')!;
        role.value = 'tanar';
        role.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        expect(page.textContent).toContain('Jelentkezem magántanárnak');
        const subject = page.querySelector<HTMLInputElement>('.tobbvalaszto input')!;
        subject.checked = true;
        subject.dispatchEvent(new Event('change'));
        page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        const http = TestBed.inject(HttpTestingController);
        http.expectNone('/api/auth/regisztracio');
        const experience = page.querySelector<HTMLTextAreaElement>('#tapasztalat-leiras')!;
        experience.value = 'Három év korrepetálás.';
        experience.dispatchEvent(new Event('input'));
        for (const id of ['igazolvany', 'vegzettseg']) {
            const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
            Object.defineProperty(input, 'files', {
                value: [new File(['test'], `${id}.png`, { type: 'image/png' })],
            });
            input.dispatchEvent(new Event('change'));
        }
        page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        const req = http.expectOne('/api/auth/regisztracio');
        expect(req.request.body.get('tapasztalat_leiras')).toBe('Három év korrepetálás.');
        expect(req.request.body.get('igazolvany')).toBeInstanceOf(File);
        expect(req.request.body.get('vegzettseg')).toBeInstanceOf(File);
        req.flush({ error: 'hiba' }, { status: 400, statusText: 'Bad Request' });
        http.verify();
    });
    it('sikeres regisztráció után a bejelentkezési hibát külön jelzi', async () => {
        const oldal = component as unknown as {
            urlap: { setValue(adatok: object): void };
            regisztral(): Promise<void>;
            hiba(): string;
            kuldes(): boolean;
        };
        oldal.urlap.setValue({
            nev: 'Teszt Diák',
            email: 'teszt@example.invalid',
            jelszo: 'teszt-jelszo',
            szerepkor: 'diak',
            tantargy: ['angol'],
            tanulasi_cel: ['felveteli'],
            tapasztalat_leiras: '',
        });
        const folyamat = oldal.regisztral();
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/regisztracio').flush({ data: { id: 1 } });
        await Promise.resolve();
        http.expectOne('/api/auth/bejelentkezes').flush(
            { error: 'hiba' },
            { status: 401, statusText: 'Unauthorized' },
        );
        await folyamat;
        expect(oldal.hiba()).toContain('A regisztráció sikerült, de a bejelentkezés nem.');
        expect(oldal.kuldes()).toBe(false);
        http.verify();
    });
    it('az oldal elhagyásakor megszakítja a kérést és nem indít bejelentkezést', async () => {
        const oldal = component as unknown as {
            urlap: { setValue(adatok: object): void };
            regisztral(): Promise<void>;
        };
        oldal.urlap.setValue({
            nev: 'Teszt Diák',
            email: 'teszt@example.invalid',
            jelszo: 'teszt-jelszo',
            szerepkor: 'diak',
            tantargy: ['angol'],
            tanulasi_cel: ['felveteli'],
            tapasztalat_leiras: '',
        });
        const folyamat = oldal.regisztral();
        const http = TestBed.inject(HttpTestingController);
        const keres = http.expectOne('/api/auth/regisztracio');
        fixture.destroy();
        expect(keres.cancelled).toBe(true);
        await folyamat;
        http.expectNone('/api/auth/bejelentkezes');
        http.verify();
    });
});
