import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';

interface Jelentkezes { fiok_id:number; nev:string; tantargyak:string[] | string; tapasztalat_leiras:string; letrehozva:string; dokumentumok_szama:number; }
@Component({ selector:'app-admin-jelentkezesek', imports:[DatePipe], templateUrl:'./admin-jelentkezesek.html', styleUrl:'./admin-jelentkezesek.css' })
export class AdminJelentkezesek {
  private readonly http = inject(HttpClient);
  protected readonly jelentkezesek = signal<Jelentkezes[]>([]);
  protected readonly betoltes = signal(true);
  protected readonly hiba = signal('');
  protected readonly uzenet = signal('');
  protected readonly folyamatban = signal(false);
  constructor() { this.frissit(); }
  protected targyak(v:string[] | string):string {
    if (Array.isArray(v)) return v.join(', ');
    try { const a:unknown = JSON.parse(v); return Array.isArray(a) ? a.join(', ') : ''; } catch { return ''; }
  }
  protected frissit():void {
    this.betoltes.set(true); this.hiba.set('');
    this.http.get<{data:Jelentkezes[]}>('/api/auth/admin/jelentkezesek').subscribe({next: r => {this.jelentkezesek.set(r.data); this.betoltes.set(false);}, error:()=>{this.hiba.set('Nem sikerült betölteni a jelentkezéseket.'); this.betoltes.set(false);}});
  }
  protected elbiral(j:Jelentkezes, muvelet:'approve'|'reject'):void {
    if (this.folyamatban() || !window.confirm(`${j.nev} jelentkezésének ${muvelet === 'approve' ? 'jóváhagyása' : 'elutasítása'}?`)) return;
    this.folyamatban.set(true); this.hiba.set(''); this.uzenet.set('');
    this.http.post(`/api/auth/admin/jelentkezesek/${j.fiok_id}/dontes`,{muvelet}).subscribe({next:()=>{this.folyamatban.set(false); this.uzenet.set(muvelet === 'approve' ? 'A jelentkezést jóváhagytad. A tanár ezután maga teheti közzé az adatlapját.' : 'A jelentkezést elutasítottad.'); this.frissit();},error:()=>{this.folyamatban.set(false);this.hiba.set('Nem sikerült rögzíteni a döntést. Frissítsd a listát, és próbáld újra.');}});
  }
}
