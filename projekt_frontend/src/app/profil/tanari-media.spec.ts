import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TanariMedia } from './tanari-media';

describe('Tanári média', () => {
 beforeEach(async () => { await TestBed.configureTestingModule({imports:[TanariMedia],providers:[provideHttpClient(),provideHttpClientTesting()]}).compileComponents(); });
 it('a tulajdonos fájljait megjeleníti és az oklevél közzétételéhez hozzájárulást kér', async () => {
  const fixture=TestBed.createComponent(TanariMedia);const http=TestBed.inject(HttpTestingController);
  http.expectOne('/api/auth/media').flush({data:[{id:12,tipus:'oklevel',cim:'Oklevél',leiras:'',sorrend:0}]});fixture.detectChanges();await fixture.whenStable();
  const page:HTMLElement=fixture.nativeElement;expect(page.textContent).toContain('Végzettségek és oklevelek');expect(page.textContent).toContain('személyes azonosítókat');expect(page.textContent).toContain('Jogosult vagyok a dokumentum közzétételére.');expect(page.querySelector('a[href="/api/auth/media/12"]')).toBeTruthy();
  const button=Array.from(page.querySelectorAll('button')).find(b=>b.textContent?.includes('Oklevél hozzáadása'))!;expect(button.disabled).toBe(true);http.verify();
 });
});