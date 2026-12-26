import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminJelentkezesek } from './admin-jelentkezesek';

describe('Tanári jelentkezések adminisztrációja', () => {
    beforeEach(() =>
        TestBed.configureTestingModule({
            imports: [AdminJelentkezesek],
            providers: [provideHttpClient(), provideHttpClientTesting()],
        }),
    );
    it('betölt, megjeleníti a jelentkezést és csak megerősítés után dönt', () => {
        const fixture = TestBed.createComponent(AdminJelentkezesek),
            http = TestBed.inject(HttpTestingController);
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Jelentkezések betöltése');
        http.expectOne('/api/auth/admin/jelentkezesek').flush({
            data: [
                {
                    fiok_id: 42,
                    nev: 'Minta Tanár',
                    tantargyak: ['angol'],
                    tapasztalat_leiras: 'Tapasztalat',
                    letrehozva: '2026-12-01',
                    dokumentumok_szama: 2,
                },
            ],
        });
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Minta Tanár');
        const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
        const button: HTMLButtonElement = fixture.nativeElement.querySelector('article button');
        button.click();
        http.expectNone('/api/auth/admin/jelentkezesek/42/dontes');
        button.click();
        const decision = http.expectOne('/api/auth/admin/jelentkezesek/42/dontes');
        expect(decision.request.body).toEqual({ muvelet: 'approve' });
        decision.flush({ data: { sikeres: true } });
        http.expectOne('/api/auth/admin/jelentkezesek').flush({ data: [] });
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('jóváhagytad');
        expect(fixture.nativeElement.textContent).toContain('nincs elbírálásra váró');
        confirm.mockRestore();
        http.verify();
    });
    it('betöltési hibát mutat és újrapróbálható', () => {
        const fixture = TestBed.createComponent(AdminJelentkezesek),
            http = TestBed.inject(HttpTestingController);
        fixture.detectChanges();
        http.expectOne('/api/auth/admin/jelentkezesek').flush({}, { status: 500, statusText: 'Error' });
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Nem sikerült betölteni');
        (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
        http.expectOne('/api/auth/admin/jelentkezesek').flush({ data: [] });
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('nincs elbírálásra váró');
        http.verify();
    });
});
