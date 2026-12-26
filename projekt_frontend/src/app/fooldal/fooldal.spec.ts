import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Fooldal } from './fooldal';

describe('Fooldal', () => {
    let component: Fooldal;
    let fixture: ComponentFixture<Fooldal>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Fooldal],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();

        fixture = TestBed.createComponent(Fooldal);
        component = fixture.componentInstance;
        await fixture.whenStable();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('a főoldalról közvetlenül elérhető a tanárkereső', () => {
        fixture.detectChanges();
        const hero: HTMLElement = fixture.nativeElement.querySelector('.hero');
        const link = hero.querySelector<HTMLAnchorElement>('.hero-actions .button');
        expect(link?.textContent?.trim()).toBe('Tanárt keresek');
        expect(link?.getAttribute('href')).toBe('/tanarok');
        expect(hero.querySelector('.text-link')?.textContent?.trim()).toBe('Hogyan működik?');
        expect(hero.querySelector<HTMLAnchorElement>('.text-link')?.getAttribute('href')).toBe(
            '/fooldal#hogyan-mukodik',
        );
        expect(hero.querySelector('h1')?.textContent?.trim()).toBe('Találd meg a hozzád illő magántanárt.');
    });
});
