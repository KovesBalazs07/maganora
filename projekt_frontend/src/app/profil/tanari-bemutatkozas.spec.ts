import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { TanariBemutatkozas } from './tanari-bemutatkozas';

describe('Tanári bemutatkozás szakaszai', () => {
    it('a címsorokra ugrik, és megőrzi a mentetlen mezőket mentés vagy feltöltés nélkül', async () => {
        await TestBed.configureTestingModule({
            imports: [TanariBemutatkozas],
            providers: [provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
        const fixture = TestBed.createComponent(TanariBemutatkozas);
        const http = TestBed.inject(HttpTestingController);
        http.expectOne('/api/auth/tanari-profil').flush({ data: null });
        fixture.detectChanges();
        http.expectOne('/api/auth/media').flush({ data: [] });
        fixture.detectChanges();
        await fixture.whenStable();
        const page: HTMLElement = fixture.nativeElement;
        expect(
            page.querySelector<HTMLInputElement>('input[name="oradij"]')?.closest('label')?.textContent,
        ).toContain('Nettó óradíj (Ft)');
        const input = page.querySelector<HTMLInputElement>('input[name="nev"]')!;
        input.value = 'Mentetlen szöveg';
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        await fixture.whenStable();
        const targets = ['tanari-media', 'tanari-oklevelek', 'tanari-adatlap'];
        for (const id of targets) {
            const target = page.querySelector<HTMLElement>('#' + id)!;
            target.scrollIntoView = vi.fn();
            const focus = vi.spyOn(target, 'focus');
            const event = new MouseEvent('click', { bubbles: true, cancelable: true });
            page.querySelector<HTMLAnchorElement>(`a[href="#${id}"]`)!.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
            expect(target.scrollIntoView).toHaveBeenCalled();
            expect(focus).toHaveBeenCalled();
            expect(input.value).toBe('Mentetlen szöveg');
        }
        http.expectNone((req) => req.method !== 'GET');
        http.verify();
    });
});
