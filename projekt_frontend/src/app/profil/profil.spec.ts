import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Profil } from './profil';

describe('Profil', () => {
    let component: Profil;
    let fixture: ComponentFixture<Profil>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Profil],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();

        fixture = TestBed.createComponent(Profil);
        component = fixture.componentInstance;
        fixture.detectChanges();
        const http = TestBed.inject(HttpTestingController);
        http.expectOne({ method: 'GET', url: '/api/auth/profil' }).flush({
            data: { id: 1, nev: 'Teszt Diák', email: 'teszt@example.com' },
        });
        await fixture.whenStable();
        http.verify();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('shows the name and email returned by the API', () => {
        const page: HTMLElement = fixture.nativeElement;
        expect(page.querySelector('dl')?.textContent).toContain('Teszt Diák');
        expect(page.querySelector('dl')?.textContent).toContain('teszt@example.com');
    });
});

describe('Tanári jelentkezés állapota', () => {
    it.each([
        ['pending', 'Elbírálás alatt'],
        ['rejected', 'Elutasítva'],
    ])('a(z) %s állapotot saját profilban mutatja', async (allapot, szoveg) => {
        await TestBed.configureTestingModule({
            imports: [Profil],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
        const fixture = TestBed.createComponent(Profil);
        fixture.detectChanges();
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/profil').flush({
            data: {
                id: 1,
                nev: 'Jelentkező',
                email: 'test@example.invalid',
                szerepkor: null,
                jelentkezes_allapot: allapot,
            },
        });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(fixture.nativeElement.textContent).toContain(szoveg);
        expect(fixture.nativeElement.querySelector('app-tanari-bemutatkozas')).toBeNull();
        expect(fixture.nativeElement.querySelector('input[type="file"]')).toBeNull();
        http.expectNone('/api/auth/naptar');
        fixture.destroy();
        http.verify();
    });
    it('jóváhagyás után mutatja az állapotot és a tanári szerkesztőt', async () => {
        await TestBed.configureTestingModule({
            imports: [Profil],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
        const fixture = TestBed.createComponent(Profil);
        fixture.detectChanges();
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/profil').flush({
            data: {
                id: 1,
                nev: 'Tanár',
                email: 'test@example.invalid',
                szerepkor: 'tanar',
                jelentkezes_allapot: 'approved',
            },
        });
        http.expectOne('/api/auth/naptar').flush({ data: { idopontok: [] } });
        fixture.detectChanges();
        http.expectOne('/api/auth/tanari-profil').flush({ data: null });
        fixture.detectChanges();
        http.expectOne('/api/auth/media').flush({ data: [] });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(fixture.nativeElement.textContent).toContain('Jóváhagyva');
        expect(fixture.nativeElement.querySelector('app-tanari-bemutatkozas')).toBeTruthy();
        fixture.destroy();
        http.verify();
    });
});
