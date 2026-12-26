import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { vi } from 'vitest';

describe('App', () => {
    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [App],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
        }).compileComponents();
    });

    it('should create the app', () => {
        const fixture = TestBed.createComponent(App);
        const app = fixture.componentInstance;
        expect(app).toBeTruthy();
    });

    it('should render the router outlet', async () => {
        const fixture = TestBed.createComponent(App);
        await fixture.whenStable();
        const compiled = fixture.nativeElement as HTMLElement;
        expect(compiled.querySelector('router-outlet')).toBeTruthy();
    });

    it('Escape bezárja a mobilmenüt és visszaadja a fókuszt a menügombnak', () => {
        const fixture = TestBed.createComponent(App);
        fixture.detectChanges();
        const page: HTMLElement = fixture.nativeElement;
        const menu = page.querySelector<HTMLDetailsElement>('.mobile-navigation')!;
        const toggle = menu.querySelector<HTMLElement>('summary')!;
        const link = menu.querySelector<HTMLElement>('a')!;
        const focus = vi.spyOn(toggle, 'focus');
        menu.open = true;
        link.focus();
        link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(menu.open).toBe(false);
        expect(focus).toHaveBeenCalled();
    });
});
