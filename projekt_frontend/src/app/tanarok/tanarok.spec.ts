import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { of } from 'rxjs';
import { Tanarok } from './tanarok';

const tanar = {
    tanar_id: 14,
    megjelenitett_nev: 'Kovács Anna',
    rovid_bemutatkozas: 'Türelmes oktatás.',
    bemutatkozas: 'Részletes bemutatkozás.',
    tantargyak: ['angol'],
    tapasztalat: 5,
    oradij: 6000,
    forma: 'mindkettő',
    varos: 'Szeged',
    celcsoportok: ['felnott'],
    modszerek: 'Gyakorlás.',
    celok: ['erettsegi'],
    publikus: true,
};
describe('Tanárkereső', () => {
    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Tanarok],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
    });
    it('a HTTP-válasz után automatikusan megjeleníti a tanárokat', async () => {
        const fixture = TestBed.createComponent(Tanarok);
        fixture.autoDetectChanges();
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/tanarok').flush({ data: [tanar] });
        await fixture.whenStable();
        expect(fixture.nativeElement.textContent).toContain('Kovács Anna');
        http.verify();
    });
    it('megjeleníti a kapott tanárt, és név, tantárgy és díj alapján szűr', async () => {
        const fixture = TestBed.createComponent(Tanarok);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/tanarok').flush({ data: [tanar] });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        expect(page.textContent).toContain('Kovács Anna');
        expect(page.querySelector('.kartya h2')?.textContent?.trim()).toBe('Kovács Anna');
        expect(page.querySelector('.kartya .profilfej p')?.textContent?.trim()).toBe('Angol');
        expect(page.querySelector('.kartya .oradij')?.textContent?.trim().replace(/\s/g, ' ')).toBe(
            '6 000 Ft / óra (nettó)',
        );
        expect(page.textContent).toContain('Legmagasabb nettó óradíj (Ft)');
        expect(page.querySelector('.talalatszam')?.textContent?.trim()).toBe('1 tanár');
        expect(page.querySelector('a.gomb')?.getAttribute('href')).toBe('/tanarok/14');
        const inputs = page.querySelectorAll<HTMLInputElement>('input');
        inputs[0].value = 'más név';
        inputs[0].dispatchEvent(new Event('input'));
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.textContent).not.toContain('Kovács Anna');
        expect(page.querySelector('.talalatszam')?.textContent?.trim()).toBe('0 tanár');
        inputs[0].value = 'kovács';
        inputs[0].dispatchEvent(new Event('input'));
        const select = page.querySelectorAll<HTMLSelectElement>('select');
        select[0].value = 'fizika';
        select[0].dispatchEvent(new Event('change'));
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.textContent).not.toContain('Kovács Anna');
        select[0].value = 'angol';
        select[0].dispatchEvent(new Event('change'));
        inputs[1].value = '5000';
        inputs[1].dispatchEvent(new Event('input'));
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.textContent).not.toContain('Kovács Anna');
        inputs[1].value = '7000';
        inputs[1].dispatchEvent(new Event('input'));
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.textContent).toContain('Kovács Anna');
        expect(page.querySelector('.talalatszam')?.textContent?.trim()).toBe('1 tanár');
        expect(page.querySelectorAll('button.szuro-torles')).toHaveLength(1);
        page.querySelector<HTMLButtonElement>('button.szuro-torles')!.click();
        fixture.detectChanges();
        await fixture.whenStable();
        expect(inputs[0].value).toBe('');
        expect(inputs[1].value).toBe('');
        expect(Array.from(select).map((s) => s.value)).toEqual(['']);
        expect(page.querySelector('button.szuro-torles')).toBeNull();
        expect(page.textContent).toContain('Kovács Anna');
        http.verify();
    });

    it('hiba után újratölt és megőrzi a szűrőt; a szűrők törölhetők', async () => {
        const fixture = TestBed.createComponent(Tanarok);
        const http = TestBed.inject(HttpTestingController);
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        expect(page.textContent).toContain('Tanárok betöltése');
        expect(page.querySelector('.talalatszam')).toBeNull();
        const input = page.querySelector<HTMLInputElement>('input[type="search"]')!;
        input.value = 'nincs ilyen';
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        await fixture.whenStable();
        http.expectOne('/api/tanarok').flush({}, { status: 500, statusText: 'Error' });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(page.textContent).toContain('Nem sikerült betölteni a tanárokat.');
        expect(page.querySelector('.talalatszam')).toBeNull();
        Array.from(page.querySelectorAll<HTMLButtonElement>('button'))
            .find((b) => b.textContent?.trim() === 'Újrapróbálás')!
            .click();
        fixture.detectChanges();
        expect(page.textContent).toContain('Tanárok betöltése');
        http.expectOne('/api/tanarok').flush({ data: [tanar] });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(input.value).toBe('nincs ilyen');
        expect(page.textContent).toContain('Nincs találat a megadott szűrőkkel.');
        page.querySelector<HTMLButtonElement>('button.szuro-torles')!.click();
        fixture.detectChanges();
        await fixture.whenStable();
        expect(input.value).toBe('');
        expect(page.textContent).toContain('Kovács Anna');
        http.verify();
    });

    it('üres közzétett lista esetén külön üzenetet jelenít meg', async () => {
        const fixture = TestBed.createComponent(Tanarok);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/tanarok').flush({ data: [] });
        fixture.detectChanges();
        await fixture.whenStable();
        expect(fixture.nativeElement.textContent).toContain('Jelenleg nincs közzétett tanári adatlap.');
        http.verify();
    });

    it('a nyilvános adatlapról az azonosítóval nyitja meg a naptárat', async () => {
        TestBed.overrideProvider(ActivatedRoute, {
            useValue: { paramMap: of(convertToParamMap({ id: '14' })) },
        });
        const fixture = TestBed.createComponent(Tanarok);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/tanarok/14').flush({ data: tanar });
        http.expectOne('/api/tanarok/14/media').flush({
            data: [
                { id: 2, tipus: 'video', cim: '', leiras: '', sorrend: 1 },
                { id: 3, tipus: 'oklevel', cim: 'Diploma', leiras: 'Leírás', sorrend: 2 },
            ],
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        expect(page.textContent).toContain('Részletes bemutatkozás.');
        expect(page.querySelector('.adatlap .oradij')?.textContent?.trim().replace(/\s/g, ' ')).toBe(
            '6 000 Ft / óra (nettó)',
        );
        expect(page.querySelector('a.gomb')?.getAttribute('href')).toBe('/naptar?tanar=14');
        expect(page.querySelectorAll('.profil-muveletek a')).toHaveLength(2);
        expect(page.querySelector('.profil-muveletek .uzenet-gomb')?.getAttribute('href')).toBe(
            '/uzenetek?tanar=14',
        );
        expect(
            page.querySelector('.adatlap-fejlec')?.nextElementSibling?.classList.contains('foglalasi-kartya'),
        ).toBe(true);
        expect(
            page
                .querySelector('.foglalasi-kartya')
                ?.nextElementSibling?.classList.contains('adatlap-tartalom'),
        ).toBe(true);
        expect(page.querySelector('.adatlap-tartalom video')?.getAttribute('src')).toBe('/api/media/2');
        expect(page.querySelector('.oklevel-galeria button')?.getAttribute('aria-label')).toBe(
            'Diploma megtekintése',
        );
        expect(page.querySelector('.oklevel-galeria img')?.getAttribute('src')).toBe('/api/media/3');
        expect(page.querySelector('.profil-rovid')?.textContent).toContain('Türelmes oktatás.');
        expect(page.querySelector<HTMLAnchorElement>('.vissza')?.getAttribute('href')).toBe('/tanarok');
        expect(page.querySelector('.idopont-elozetes')).toBeNull();
        http.expectNone('/api/auth/naptar');
        http.verify();
    });
    it('a kiválasztott oklevelet nyitja meg, kezeli a hibát és visszaadja a fókuszt', async () => {
        TestBed.overrideProvider(ActivatedRoute, {
            useValue: { paramMap: of(convertToParamMap({ id: '14' })) },
        });
        const fixture = TestBed.createComponent(Tanarok);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/tanarok/14').flush({ data: tanar });
        http.expectOne('/api/tanarok/14/media').flush({
            data: [{ id: 3, tipus: 'oklevel', cim: 'Diploma', leiras: 'Leírás', sorrend: 1 }],
        });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        const dialog = page.querySelector<HTMLDialogElement>('dialog')!;
        const nyito = page.querySelector<HTMLButtonElement>('.oklevel-belyeg')!;
        dialog.showModal = () => dialog.setAttribute('open', '');
        dialog.close = () => {
            dialog.removeAttribute('open');
            dialog.dispatchEvent(new Event('close'));
        };
        nyito.click();
        fixture.detectChanges();
        await fixture.whenStable();
        expect(dialog.open).toBe(true);
        expect(dialog.textContent).toContain('Diploma');
        expect(dialog.textContent).toContain('Leírás');
        expect(dialog.querySelector('img')?.getAttribute('src')).toBe('/api/media/3');
        const buttons = dialog.querySelectorAll<HTMLButtonElement>('.oklevel-vezerlok button');
        buttons[0].click();
        fixture.detectChanges();
        expect(dialog.querySelector('.oklevel-kepkeret')?.classList.contains('nagyitva')).toBe(true);
        buttons[1].click();
        fixture.detectChanges();
        expect(dialog.querySelector('.oklevel-kepkeret')?.classList.contains('nagyitva')).toBe(false);
        dialog.querySelector('img')!.dispatchEvent(new Event('error'));
        fixture.detectChanges();
        expect(dialog.textContent).toContain('Az oklevél képe nem tölthető be.');
        const fokusz = vi.spyOn(nyito, 'focus');
        dialog.querySelector<HTMLButtonElement>('.oklevel-bezaras')!.click();
        fixture.detectChanges();
        expect(dialog.open).toBe(false);
        expect(fokusz).toHaveBeenCalled();
        fixture.destroy();
        http.verify();
    });

    it('üres opcionális részeket és ismétlődő bemutatkozást nem jelenít meg', async () => {
        TestBed.overrideProvider(ActivatedRoute, {
            useValue: { paramMap: of(convertToParamMap({ id: '14' })) },
        });
        const fixture = TestBed.createComponent(Tanarok);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/tanarok/14').flush({
            data: {
                ...tanar,
                bemutatkozas: tanar.rovid_bemutatkozas,
                modszerek: '',
                celcsoportok: [],
                celok: [],
                forma: 'online',
                varos: '',
            },
        });
        http.expectOne('/api/tanarok/14/media').flush({ data: [] });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        expect(page.querySelectorAll('.adatlap-tartalom section')).toHaveLength(0);
        expect(page.querySelector('.oklevel-belyeg')).toBeNull();
        expect(page.querySelector('.profil-tenyek')?.textContent).not.toContain('Helyszín');
        expect(page.querySelectorAll('.profil-muveletek a')).toHaveLength(2);
        http.verify();
    });
});
