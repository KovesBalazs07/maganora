import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { Bejelentkezes } from './bejelentkezes';

describe('Bejelentkezes', () => {
    let component: Bejelentkezes;
    let fixture: ComponentFixture<Bejelentkezes>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Bejelentkezes],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();

        fixture = TestBed.createComponent(Bejelentkezes);
        component = fixture.componentInstance;
        await fixture.whenStable();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('submits the credentials and shows the API error for an invalid password', async () => {
        const page: HTMLElement = fixture.nativeElement;
        for (const [id, value] of [
            ['belepes-email', 'teszt@example.com'],
            ['belepes-jelszo', 'hibas-jelszo'],
        ]) {
            const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
            input.value = value;
            input.dispatchEvent(new Event('input'));
        }
        page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        const http = TestBed.inject(HttpTestingController);
        const request = http.expectOne({ method: 'POST', url: '/api/auth/bejelentkezes' });
        expect(request.request.body).toEqual({ email: 'teszt@example.com', jelszo: 'hibas-jelszo' });
        request.flush(
            { error: 'Hibás e-mail-cím vagy jelszó.' },
            { status: 401, statusText: 'Unauthorized' },
        );
        await fixture.whenStable();
        expect(page.querySelector('[role="alert"]')?.textContent).toContain('Hibás e-mail-cím vagy jelszó.');
        http.verify();
    });

    it('szolgáltatási hiba esetén nem jeleníti meg a szerver részleteit', async () => {
        const page: HTMLElement = fixture.nativeElement;
        for (const [id, value] of [
            ['belepes-email', 'teszt@example.com'],
            ['belepes-jelszo', 'teszt-jelszo'],
        ]) {
            const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
            input.value = value;
            input.dispatchEvent(new Event('input'));
        }
        page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/bejelentkezes').flush(
            { error: 'Szerverhiba. Ellenőrizd az adatbázis-kapcsolatot is.' },
            { status: 500, statusText: 'Error' },
        );
        await fixture.whenStable();
        expect(page.querySelector('[role="alert"]')?.textContent).toContain(
            'A bejelentkezés most nem érhető el. Kérjük, próbáld újra később.',
        );
        http.verify();
    });
    it('jelentkezőként a személyes állapotnézetre lép', async () => {
        const page: HTMLElement = fixture.nativeElement;
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        for (const [id, value] of [
            ['belepes-email', 'tanar@example.invalid'],
            ['belepes-jelszo', 'teszt-jelszo'],
        ]) {
            const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
            input.value = value;
            input.dispatchEvent(new Event('input'));
        }
        page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/bejelentkezes').flush({
            data: {
                id: 1,
                nev: 'Jelentkező',
                email: 'tanar@example.invalid',
                szerepkor: null,
                jelentkezes_allapot: 'pending',
            },
        });
        await Promise.resolve();
        expect(navigate).toHaveBeenCalledWith(['/profil']);
        http.verify();
    });
});

describe('Foglalás folytatása bejelentkezés után', () => {
    it('hibás bejelentkezés után is megőrzi a tanárt és a hónapot, és csak diákot irányít vissza', async () => {
        await TestBed.configureTestingModule({
            imports: [Bejelentkezes],
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            queryParamMap: convertToParamMap({
                                tanar: '23',
                                honap: '2027-01',
                                returnUrl: 'https://example.com',
                            }),
                        },
                    },
                },
            ],
        }).compileComponents();
        const router = TestBed.inject(Router);
        const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
        const fixture = TestBed.createComponent(Bejelentkezes);
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        const http = TestBed.inject(HttpTestingController);
        for (const [id, value] of [
            ['belepes-email', 'teszt@example.com'],
            ['belepes-jelszo', 'teszt-jelszo'],
        ]) {
            const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
            input.value = value;
            input.dispatchEvent(new Event('input'));
        }
        const submit = () =>
            page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        submit();
        http.expectOne('/api/auth/bejelentkezes').flush(
            { error: 'Hibás e-mail-cím vagy jelszó.' },
            { status: 401, statusText: 'Unauthorized' },
        );
        await Promise.resolve();
        expect(navigate).not.toHaveBeenCalled();
        submit();
        http.expectOne('/api/auth/bejelentkezes').flush({
            data: { id: 1, nev: 'Diák', email: 'teszt@example.com' },
        });
        await Promise.resolve();
        http.expectOne('/api/auth/profil').flush({
            data: { id: 1, nev: 'Diák', email: 'teszt@example.com', szerepkor: 'diak' },
        });
        await Promise.resolve();
        expect(navigate).toHaveBeenCalledWith(['/naptar'], { queryParams: { tanar: 23, honap: '2027-01' } });
        http.expectNone('/api/auth/naptar/foglalas');
        http.verify();
    });

    it('tanári fiókot nem irányít foglalási folytatásra', async () => {
        await TestBed.configureTestingModule({
            imports: [Bejelentkezes],
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: { queryParamMap: convertToParamMap({ tanar: '23', honap: '2027-01' }) },
                    },
                },
            ],
        }).compileComponents();
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        const fixture = TestBed.createComponent(Bejelentkezes);
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        const http = TestBed.inject(HttpTestingController);
        for (const [id, value] of [
            ['belepes-email', 'teszt@example.com'],
            ['belepes-jelszo', 'teszt-jelszo'],
        ]) {
            const input = page.querySelector<HTMLInputElement>(`#${id}`)!;
            input.value = value;
            input.dispatchEvent(new Event('input'));
        }
        page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        http.expectOne('/api/auth/bejelentkezes').flush({ data: { id: 1, nev: 'Tanár' } });
        await Promise.resolve();
        http.expectOne('/api/auth/profil').flush({ data: { id: 1, nev: 'Tanár', szerepkor: 'tanar' } });
        await Promise.resolve();
        expect(navigate).toHaveBeenCalledWith(['/fooldal']);
        http.verify();
    });
});
