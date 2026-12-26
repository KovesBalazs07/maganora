import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Naptar } from './naptar';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

describe('Naptar', () => {
    let component: Naptar;
    let fixture: ComponentFixture<Naptar>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Naptar],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();

        fixture = TestBed.createComponent(Naptar);
        component = fixture.componentInstance;
        TestBed.inject(HttpTestingController)
            .expectOne('/api/auth/profil')
            .flush({}, { status: 401, statusText: 'Unauthorized' });
        await fixture.whenStable();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('allows moving between months', async () => {
        const page: HTMLElement = fixture.nativeElement;
        const eredeti = page.querySelector('.honap-fejlec h2')?.textContent;
        page.querySelector<HTMLButtonElement>('[aria-label="Következő hónap"]')!.click();
        await fixture.whenStable();
        expect(page.querySelector('.honap-fejlec h2')?.textContent).not.toBe(eredeti);
        page.querySelector<HTMLButtonElement>('[aria-label="Előző hónap"]')!.click();
        await fixture.whenStable();
        expect(page.querySelector('.honap-fejlec h2')?.textContent).toBe(eredeti);
    });

    it('selects a day and keeps the selection when navigating between months', async () => {
        const page: HTMLElement = fixture.nativeElement;
        const day = page.querySelector<HTMLButtonElement>('button.nap-gomb')!;
        day.click();
        await fixture.whenStable();
        expect(day.getAttribute('aria-pressed')).toBe('true');
        page.querySelector<HTMLButtonElement>('[aria-label="Következő hónap"]')!.click();
        await fixture.whenStable();
        expect(page.querySelector('button.nap-gomb[aria-pressed="true"]')).toBeNull();
        page.querySelector<HTMLButtonElement>('[aria-label="Előző hónap"]')!.click();
        await fixture.whenStable();
        expect(page.querySelector('button.nap-gomb[aria-pressed="true"]')).toBeTruthy();
    });
});

describe('Diák naptár elérhetősége', () => {
    it('a mai kiválasztott nap elérhetősége és akadálymentes állapotai együtt megmaradnak', async () => {
        await TestBed.configureTestingModule({
            imports: [Naptar],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
        const fixture = TestBed.createComponent(Naptar);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/profil').flush({ data: { id: 1, nev: 'Diák', szerepkor: 'diak' } });
        const ma = new Date();
        const datum = `${ma.getFullYear()}-${String(ma.getMonth() + 1).padStart(2, '0')}-${String(ma.getDate()).padStart(2, '0')}`;
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: {
                szerepkor: 'diak',
                idopontok: [
                    {
                        id: 1,
                        datum,
                        kezdete: '23:00',
                        vege: '23:30',
                        tipus: 'online',
                        diak_id: null,
                        jovobeli: 1,
                        tanar_id: 23,
                        tanar_nev: 'Tanár',
                        tantargy: 'angol',
                        celok: [],
                    },
                ],
            },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        const today = page.querySelector<HTMLButtonElement>('.nap-gomb.ma')!;
        expect(page.querySelector('.reszletek')?.classList.contains('napvaltas-a')).toBe(false);
        today.click();
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.querySelector('.reszletek')?.classList.contains('napvaltas-a')).toBe(true);
        today.click();
        fixture.detectChanges();
        expect(page.querySelector('.reszletek')?.classList.contains('napvaltas-a')).toBe(true);
        expect(today.getAttribute('aria-current')).toBe('date');
        expect(today.getAttribute('aria-pressed')).toBe('true');
        expect(today.getAttribute('aria-label')).toContain('mai nap, kiválasztva, 1 szabad időpont');
        expect(today.closest('.kivalasztott')?.querySelector('.szabad-szam')?.textContent?.trim()).toBe(
            '1 szabad időpont',
        );
        const masik = Array.from(page.querySelectorAll<HTMLButtonElement>('.nap-gomb')).find(
            (gomb) => gomb !== today,
        )!;
        masik.click();
        fixture.detectChanges();
        expect(page.querySelector('.reszletek')?.classList.contains('napvaltas-b')).toBe(true);
        http.verify();
    });
    it('csak a foglalható, szűrt időpontokat számolja; hónapváltáskor frissít és hiba esetén elrejti a számot', async () => {
        await TestBed.configureTestingModule({
            imports: [Naptar],
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: ActivatedRoute,
                    useValue: { queryParamMap: of(convertToParamMap({ tanar: '23' })) },
                },
            ],
        }).compileComponents();
        const fixture = TestBed.createComponent(Naptar);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/tanarok/23').flush({ data: { megjelenitett_nev: 'Teszt Tanár' } });
        http.expectOne('/api/auth/profil').flush({ data: { id: 1, nev: 'Diák', szerepkor: 'diak' } });
        const most = new Date();
        const datum = `${most.getFullYear()}-${String(most.getMonth() + 1).padStart(2, '0')}-01`;
        const alap = {
            datum,
            kezdete: '10:00:00',
            vege: '11:00:00',
            tipus: 'online',
            diak_id: null,
            jovobeli: 1,
            tanar_id: 23,
            tanar_nev: 'Tanár',
            tantargy: 'angol',
            celok: ['erettsegi'],
        };
        const lista = [
            { ...alap, id: 1 },
            { ...alap, id: 2, kezdete: '11:00:00', vege: '12:00:00' },
            { ...alap, id: 3, kezdete: '12:00:00', vege: '13:00:00', jovobeli: 0 },
            { ...alap, id: 4, kezdete: '13:00:00', vege: '14:00:00', diak_id: 7, tanar_id: 99 },
            { ...alap, id: 5, kezdete: '13:30:00', vege: '14:30:00' },
            { ...alap, id: 6, tanar_id: 99 },
        ];
        fixture.detectChanges();
        const page: HTMLElement = fixture.nativeElement;
        expect(page.querySelector('.szabad-szam')).toBeNull();
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: { szerepkor: 'diak', idopontok: lista },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.querySelector('.szabad-szam')?.textContent?.trim()).toBe('2 szabad időpont');
        expect(page.querySelector('.nap-gomb')?.getAttribute('aria-label')).toContain('2 szabad időpont');
        const keres = page.querySelector<HTMLInputElement>('input[type=search]')!;
        keres.value = 'más';
        keres.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.querySelector('.szabad-szam')).toBeNull();
        keres.value = 'tanár';
        keres.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.querySelector('.szabad-szam')?.textContent?.trim()).toBe('2 szabad időpont');
        page.querySelector<HTMLButtonElement>('[aria-label="Következő hónap"]')!.click();
        fixture.detectChanges();
        expect(page.querySelector('.szabad-szam')).toBeNull();
        const kov = new Date(most.getFullYear(), most.getMonth() + 1, 1);
        const kovDatum = `${kov.getFullYear()}-${String(kov.getMonth() + 1).padStart(2, '0')}-01`;
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: { szerepkor: 'diak', idopontok: [{ ...alap, id: 7, datum: kovDatum }] },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.querySelector('.szabad-szam')?.textContent?.trim()).toBe('1 szabad időpont');
        page.querySelector<HTMLButtonElement>('[aria-label="Következő hónap"]')!.click();
        fixture.detectChanges();
        http.expectOne((req) => req.url === '/api/auth/naptar').flush(
            { error: 'Hiba' },
            { status: 500, statusText: 'Error' },
        );
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.querySelector('.szabad-szam')).toBeNull();
        http.verify();
    });

    it('vendégnek nincs szám, a bejelentkezési link megőrzi a tanárt és hónapot', async () => {
        await TestBed.configureTestingModule({
            imports: [Naptar],
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: ActivatedRoute,
                    useValue: { queryParamMap: of(convertToParamMap({ tanar: '23', honap: '2027-01' })) },
                },
            ],
        }).compileComponents();
        const fixture = TestBed.createComponent(Naptar);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/tanarok/23').flush({ data: { megjelenitett_nev: 'Teszt Tanár' } });
        http.expectOne('/api/auth/profil').flush({}, { status: 401, statusText: 'Unauthorized' });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        const link = page.querySelector<HTMLAnchorElement>('.ertesites a')!;
        expect(link.textContent?.trim()).toBe('Bejelentkezés az időpontokhoz');
        expect(link.getAttribute('href')).toBe('/bejelentkezes?tanar=23&honap=2027-01');
        expect(page.querySelector('.szabad-szam')).toBeNull();
        http.expectNone((req) => req.url === '/api/auth/naptar');
        http.verify();
    });

    it('a diákszűrők bezárása megtartja a napot, hónapot és a szűrt időpontokat', async () => {
        await TestBed.configureTestingModule({
            imports: [Naptar],
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: ActivatedRoute,
                    useValue: { queryParamMap: of(convertToParamMap({ tanar: '23' })) },
                },
            ],
        }).compileComponents();
        const fixture = TestBed.createComponent(Naptar);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/tanarok/23').flush({ data: { megjelenitett_nev: 'Teszt Tanár' } });
        http.expectOne('/api/auth/profil').flush({ data: { id: 1, nev: 'Diák', szerepkor: 'diak' } });
        const ma = new Date();
        const datum = `${ma.getFullYear()}-${String(ma.getMonth() + 1).padStart(2, '0')}-01`;
        const alap = {
            datum,
            kezdete: '10:00',
            vege: '11:00',
            tipus: 'online',
            diak_id: null,
            jovobeli: 1,
            tanar_id: 23,
            tanar_nev: 'Teszt Tanár',
            celok: ['erettsegi'],
        };
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: {
                szerepkor: 'diak',
                idopontok: [
                    { ...alap, id: 1, tantargy: 'angol' },
                    { ...alap, id: 2, tantargy: 'matematika' },
                ],
            },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        expect(page.textContent).toContain('Kiválasztott tanár: Teszt Tanár');
        const toggle = page.querySelector<HTMLButtonElement>('.szurok-kapcsolo')!;
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        page.querySelector<HTMLButtonElement>('.nap-gomb')!.click();
        toggle.click();
        fixture.detectChanges();
        const tantargy = page.querySelector<HTMLSelectElement>('.szurok-panel select')!;
        tantargy.value = 'angol';
        tantargy.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        await fixture.whenStable();
        expect(toggle.textContent).toContain('Szűrők (1)');
        expect(page.querySelector('.szabad-szam')?.textContent?.trim()).toBe('1 szabad időpont');
        expect(page.querySelectorAll('.idopont')).toHaveLength(1);
        const month = page.querySelector('.honap-fejlec h2')?.textContent;
        toggle.click();
        fixture.detectChanges();
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        expect(page.querySelector('.nap-gomb')?.getAttribute('aria-pressed')).toBe('true');
        expect(page.querySelector('.honap-fejlec h2')?.textContent).toBe(month);
        expect(page.querySelectorAll('.idopont')).toHaveLength(1);
        toggle.click();
        fixture.detectChanges();
        expect(tantargy.value).toBe('angol');
        http.verify();
    });
});

describe('Naptári üzenetküldés', () => {
    it('foglalás után a megfelelő tanár beszélgetéséhez vezet', async () => {
        await TestBed.configureTestingModule({
            imports: [Naptar],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
        const fixture = TestBed.createComponent(Naptar);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/profil').flush({ data: { id: 1, nev: 'Diák', szerepkor: 'diak' } });
        const ma = new Date();
        const datum = `${ma.getFullYear()}-${String(ma.getMonth() + 1).padStart(2, '0')}-01`;
        const idopont = {
            id: 15,
            datum,
            kezdete: '10:00',
            vege: '11:00',
            tipus: 'online',
            diak_id: null,
            jovobeli: 1,
            tanar_id: 23,
            tanarnak_van_fiokja: 1,
            tanar_nev: 'Tanár',
            diak_nev: null,
            tantargy: 'angol',
            celok: [],
        };
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: { szerepkor: 'diak', idopontok: [idopont] },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        page.querySelector<HTMLButtonElement>('.nap-gomb')!.click();
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.querySelector('.foglalas-siker')).toBeNull();
        expect(page.querySelector('.uzenet-gomb')).toBeNull();
        page.querySelector<HTMLButtonElement>('.idopont button')!.click();
        http.expectNone('/api/auth/naptar/foglalas');
        http.expectNone((req) => req.url === '/api/auth/naptar');
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.textContent).toContain('Biztosan lefoglalod ezt az időpontot?');
        expect(page.querySelector('.foglalas-siker')).toBeNull();
        page.querySelector<HTMLButtonElement>('.idopont .megsem')!.click();
        fixture.detectChanges();
        expect(page.querySelector('.foglalas-siker')).toBeNull();
        page.querySelector<HTMLButtonElement>('.idopont button')!.click();
        http.expectNone((req) => req.url === '/api/auth/naptar');
        fixture.detectChanges();
        await fixture.whenStable();
        http.expectNone('/api/auth/naptar/foglalas');
        page.querySelector<HTMLButtonElement>('.idopont button')!.click();
        const foglalas = http.expectOne('/api/auth/naptar/foglalas');
        fixture.detectChanges();
        expect(page.querySelector('.foglalas-siker')).toBeNull();
        foglalas.flush({ data: { id: 15 } });
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: {
                szerepkor: 'diak',
                idopontok: [
                    { ...idopont, diak_id: 5 },
                    { ...idopont, id: 16, kezdete: '12:00', vege: '13:00' },
                ],
            },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const siker = page.querySelector('.foglalas-siker')!;
        expect(siker.closest('[role="status"]')?.getAttribute('aria-live')).toBe('polite');
        expect(siker.textContent).toContain('Sikeres foglalás');
        expect(siker.textContent).toContain('Tanár');
        expect(siker.textContent).toContain(
            new Intl.DateTimeFormat('hu-HU', { dateStyle: 'long' }).format(
                new Date(ma.getFullYear(), ma.getMonth(), 1),
            ),
        );
        expect(siker.textContent).toContain('10:00–11:00');
        expect(page.querySelector('.uzenet-gomb')?.getAttribute('href')).toBe('/uzenetek?tanar=23');
        page.querySelector<HTMLButtonElement>('.idopont.szabad button')!.click();
        fixture.detectChanges();
        expect(page.querySelector('.foglalas-siker')).toBeNull();
        http.expectNone((req) => req.url === '/api/auth/naptar');
        fixture.destroy();
        http.verify();
    });

    it('a szerver elutasítja a közben eltűnt időpont foglalását és frissül a naptár', async () => {
        await TestBed.configureTestingModule({
            imports: [Naptar],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
        const fixture = TestBed.createComponent(Naptar);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/profil').flush({ data: { id: 1, nev: 'Diák', szerepkor: 'diak' } });
        const ma = new Date();
        const datum = `${ma.getFullYear()}-${String(ma.getMonth() + 1).padStart(2, '0')}-01`;
        const idopont = {
            id: 15,
            datum,
            kezdete: '10:00',
            vege: '11:00',
            tipus: 'online',
            diak_id: null,
            jovobeli: 1,
            tanar_id: 23,
            tanar_nev: 'Tanár',
            celok: [],
        };
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: { szerepkor: 'diak', idopontok: [idopont] },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        page.querySelector<HTMLButtonElement>('.nap-gomb')!.click();
        fixture.detectChanges();
        page.querySelector<HTMLButtonElement>('.idopont button')!.click();
        http.expectNone((req) => req.url === '/api/auth/naptar');
        fixture.detectChanges();
        expect(page.textContent).toContain('Biztosan lefoglalod ezt az időpontot?');
        page.querySelector<HTMLButtonElement>('.idopont button')!.click();
        http.expectOne('/api/auth/naptar/foglalas').flush(
            { error: 'Ez az időpont már nem foglalható.' },
            { status: 409, statusText: 'Conflict' },
        );
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: { szerepkor: 'diak', idopontok: [] },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.textContent).toContain('Ez az időpont már nem foglalható. Válassz másikat.');
        expect(page.querySelector('.foglalas-siker')).toBeNull();
        expect(page.textContent).not.toContain('Foglalás megerősítése');
        fixture.destroy();
        http.verify();
    });

    it('a megerősítéskor közben lefoglalt időpontra érthető hibát mutat', async () => {
        await TestBed.configureTestingModule({
            imports: [Naptar],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
        const fixture = TestBed.createComponent(Naptar);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/profil').flush({ data: { id: 1, nev: 'Diák', szerepkor: 'diak' } });
        const ma = new Date();
        const datum = `${ma.getFullYear()}-${String(ma.getMonth() + 1).padStart(2, '0')}-01`;
        const idopont = {
            id: 15,
            datum,
            kezdete: '10:00',
            vege: '11:00',
            tipus: 'online',
            diak_id: null,
            jovobeli: 1,
            tanar_id: 23,
            tanar_nev: 'Tanár',
            celok: [],
        };
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: { szerepkor: 'diak', idopontok: [idopont] },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        page.querySelector<HTMLButtonElement>('.nap-gomb')!.click();
        fixture.detectChanges();
        page.querySelector<HTMLButtonElement>('.idopont button')!.click();
        http.expectNone((req) => req.url === '/api/auth/naptar');
        fixture.detectChanges();
        page.querySelector<HTMLButtonElement>('.idopont button')!.click();
        const keres = http.expectOne('/api/auth/naptar/foglalas');
        page.querySelector<HTMLButtonElement>('.idopont button')!.click();
        http.expectNone('/api/auth/naptar/foglalas');
        keres.flush(
            { error: 'Ez az időpont már nem foglalható.' },
            { status: 409, statusText: 'Conflict' },
        );
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: { szerepkor: 'diak', idopontok: [] },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.textContent).toContain('Ez az időpont már nem foglalható. Válassz másikat.');
        expect(page.querySelector('.foglalas-siker')).toBeNull();
        expect(page.textContent).not.toContain('Foglalás megerősítése');
        fixture.destroy();
        http.verify();
    });

    it('csak indok megadásával engedi lemondani a lefoglalt órát', async () => {
        await TestBed.configureTestingModule({
            imports: [Naptar],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
        const fixture = TestBed.createComponent(Naptar);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/profil').flush({ data: { id: 1, nev: 'Diák', szerepkor: 'diak' } });
        const ma = new Date();
        const datum = `${ma.getFullYear()}-${String(ma.getMonth() + 1).padStart(2, '0')}-01`;
        const idopont = {
            id: 15,
            datum,
            kezdete: '10:00',
            vege: '11:00',
            tipus: 'online',
            diak_id: 5,
            jovobeli: 1,
            tanar_id: 23,
            tanarnak_van_fiokja: 1,
            tanar_nev: 'Tanár',
            diak_nev: 'Diák',
            tantargy: 'angol',
            celok: [],
        };
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: { szerepkor: 'diak', idopontok: [idopont] },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        page.querySelector<HTMLButtonElement>('.nap-gomb')!.click();
        fixture.detectChanges();
        await fixture.whenStable();
        page.querySelector<HTMLButtonElement>('button.lemondas')!.click();
        fixture.detectChanges();
        await fixture.whenStable();
        const submit = page.querySelector<HTMLButtonElement>('.idopont button[type=submit]')!;
        expect(submit.disabled).toBe(true);
        const input = page.querySelector<HTMLTextAreaElement>('.idopont textarea')!;
        input.value = 'Betegség';
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        await fixture.whenStable();
        expect(submit.disabled).toBe(false);
        page.querySelector<HTMLFormElement>('.idopont form')!.dispatchEvent(new Event('submit'));
        const request = http.expectOne('/api/auth/naptar/lemondas');
        expect(request.request.body).toEqual({ id: 15, indok: 'Betegség' });
        request.flush({ data: { id: 15 } });
        http.expectOne((req) => req.url === '/api/auth/naptar').flush({
            data: { szerepkor: 'diak', idopontok: [] },
        });
        fixture.destroy();
        http.verify();
    });
});
