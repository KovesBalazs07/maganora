import { TestBed } from '@angular/core/testing';
import { HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TanariMedia } from './tanari-media';

describe('Tanári média', () => {
    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [TanariMedia],
            providers: [provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
    });
    it('a tulajdonos fájljait megjeleníti és az oklevél közzétételéhez hozzájárulást kér', async () => {
        const fixture = TestBed.createComponent(TanariMedia);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/media').flush({
            data: [{ id: 12, tipus: 'oklevel', cim: 'Oklevél', leiras: '', sorrend: 0 }],
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        expect(page.textContent).toContain('Végzettségek és oklevelek');
        expect(page.textContent).toContain('személyes azonosítókat');
        expect(page.textContent).toContain('Jogosult vagyok a dokumentum közzétételére.');
        expect(page.querySelector('a[href="/api/auth/media/12"]')).toBeTruthy();
        const button = Array.from(page.querySelectorAll('button')).find((b) =>
            b.textContent?.includes('Oklevél hozzáadása'),
        )!;
        expect(button.disabled).toBe(true);
        http.verify();
    });
    it('feltöltéskor mutatja a folyamatot és hiba után újra engedi a műveletet', () => {
        const fixture = TestBed.createComponent(TanariMedia);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/media').flush({ data: [] });
        const komponens = fixture.componentInstance as unknown as {
            kepFajl: File | null;
            feltolt(tipus: string): void;
            elfoglalt(): boolean;
            folyamat(): number | null;
            hiba(): string;
        };
        komponens.kepFajl = new File(['teszt'], 'teszt.png', { type: 'image/png' });
        komponens.feltolt('profilkep');
        const keres = http.expectOne('/api/auth/media/profilkep');
        expect(komponens.elfoglalt()).toBe(true);
        keres.event({ type: HttpEventType.UploadProgress, loaded: 5, total: 10 });
        expect(komponens.folyamat()).toBe(50);
        keres.flush({ error: 'Sikertelen feltöltés.' }, { status: 400, statusText: 'Bad Request' });
        expect(komponens.elfoglalt()).toBe(false);
        expect(komponens.folyamat()).toBeNull();
        expect(komponens.hiba()).toBe('Sikertelen feltöltés.');
        fixture.destroy();
        http.verify();
    });
});
