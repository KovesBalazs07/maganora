import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Chat } from './chat';

describe('Üzenetek', () => {
    it('visszalépés és beszélgetésváltás esetén külön őrzi a piszkozatokat', async () => {
        await TestBed.configureTestingModule({
            imports: [Chat],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
        const fixture = TestBed.createComponent(Chat);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/profil').flush({ data: { id: 1, nev: 'Diák', szerepkor: 'diak' } });
        http.expectOne('/api/auth/beszelgetesek').flush({
            data: [
                { id: 7, partner_nev: 'Anna', utolso_uzenet: null },
                { id: 8, partner_nev: 'Béla', utolso_uzenet: null },
            ],
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        const rows = page.querySelectorAll<HTMLButtonElement>('.beszelgetes');
        rows[0].click();
        http.expectOne('/api/auth/beszelgetesek/7/uzenetek').flush({ data: [] });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.querySelector('.mobil-chat-fejlec h2')?.textContent?.trim()).toBe('Anna');
        let input = page.querySelector<HTMLTextAreaElement>('textarea')!;
        input.value = 'Piszkozat';
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        page.querySelector<HTMLButtonElement>('.vissza')!.click();
        fixture.detectChanges();
        expect(page.querySelector('.chat-nyitva')).toBeNull();
        rows[1].click();
        http.expectOne('/api/auth/beszelgetesek/8/uzenetek').flush({ data: [] });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.querySelector<HTMLTextAreaElement>('textarea')!.value).toBe('');
        expect(page.querySelector('.mobil-chat-fejlec h2')?.textContent?.trim()).toBe('Béla');
        page.querySelector<HTMLButtonElement>('.vissza')!.click();
        fixture.detectChanges();
        rows[0].click();
        http.expectOne('/api/auth/beszelgetesek/7/uzenetek').flush({ data: [] });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.querySelector<HTMLTextAreaElement>('textarea')!.value).toBe('Piszkozat');
        http.expectNone((req) => req.method === 'POST');
        fixture.destroy();
        http.verify();
    });

    it('tanári profilról érkezve a kapott beszélgetést nyitja meg', async () => {
        await TestBed.configureTestingModule({
            imports: [Chat],
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: ActivatedRoute,
                    useValue: { snapshot: { queryParamMap: convertToParamMap({ tanar: '23' }) } },
                },
            ],
        }).compileComponents();
        const fixture = TestBed.createComponent(Chat);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/profil').flush({ data: { id: 1, nev: 'Diák', szerepkor: 'diak' } });
        http.expectOne('/api/auth/beszelgetesek').flush({ data: { id: 7 } });
        http.expectOne('/api/auth/beszelgetesek').flush({
            data: [{ id: 7, partner_nev: 'Anna', utolso_uzenet: null }],
        });
        http.expectOne('/api/auth/beszelgetesek/7/uzenetek').flush({ data: [] });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        expect(page.querySelector('.chat-nyitva')).toBeTruthy();
        expect(page.querySelector('.mobil-chat-fejlec h2')?.textContent?.trim()).toBe('Anna');
        fixture.destroy();
        http.verify();
    });
    it('megjeleníti a beszélgetést és elküldi a beírt üzenetet', async () => {
        await TestBed.configureTestingModule({
            imports: [Chat],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
        const fixture = TestBed.createComponent(Chat);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/profil').flush({ data: { id: 1, nev: 'Diák', szerepkor: 'diak' } });
        http.expectOne('/api/auth/beszelgetesek').flush({
            data: [{ id: 7, partner_nev: 'Tanár', utolso_uzenet: null }],
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        page.querySelector<HTMLButtonElement>('.beszelgetes')!.click();
        http.expectOne('/api/auth/beszelgetesek/7/uzenetek').flush({ data: [] });
        fixture.detectChanges();
        await fixture.whenStable();
        const input = page.querySelector<HTMLTextAreaElement>('textarea')!;
        input.value = 'Szia!';
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        await fixture.whenStable();
        page.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
        const request = http.expectOne('/api/auth/beszelgetesek/7/uzenetek');
        expect(request.request.method).toBe('POST');
        expect(request.request.body.szoveg).toBe('Szia!');
        request.flush({ data: { id: 1 } });
        http.expectOne('/api/auth/beszelgetesek').flush({ data: [] });
        http.expectOne('/api/auth/beszelgetesek/7/uzenetek').flush({ data: [] });
        fixture.destroy();
        http.verify();
    });
});
