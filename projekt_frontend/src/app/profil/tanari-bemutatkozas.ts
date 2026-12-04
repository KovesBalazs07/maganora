import { TanariMedia } from './tanari-media';
import { Component, ElementRef, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { TanariProfil, tantargyak, tanulasiCelok, celcsoportok } from '../tanari-profil';
import { fiokHibauzenet } from '../fiok.service';
@Component({selector:'app-tanari-bemutatkozas', imports:[FormsModule, TanariMedia], styleUrl:'./tanari-bemutatkozas.css', template: `
<section class="bemutatkozas"><h2>Tanári bemutatkozás</h2><p>Készítsd el az adatlapodat, és döntsd el, mikor legyen nyilvános.</p>
@if (betoltes()) { <p role="status">Adatlap betöltése…</p> }
@if (!betoltes() && !betoltesiHiba()) {
<nav class="szakasz-nav" aria-label="Tanári bemutatkozás szakaszai">
  <a href="#tanari-adatlap" (click)="ugras($event, 'tanari-adatlap')">Adatlap</a>
  <a href="#tanari-media" (click)="ugras($event, 'tanari-media')">Média</a>
  <a href="#tanari-oklevelek" (click)="ugras($event, 'tanari-oklevelek')">Oklevelek</a>
</nav>
<form (ngSubmit)="ment()" #urlap="ngForm">
<h3 id="tanari-adatlap" class="adatlap-cim" tabindex="-1">Adatlap</h3>
<label>Megjelenített név<input name="nev" [(ngModel)]="profil.megjelenitett_nev" maxlength="100" required></label>
<label>Rövid bemutatkozás<textarea name="rovid" [(ngModel)]="profil.rovid_bemutatkozas" maxlength="300" required></textarea></label>
<label>Részletes bemutatkozás (nem kötelező)<textarea name="bio" [(ngModel)]="profil.bemutatkozas" maxlength="5000" rows="5"></textarea></label>
<fieldset><legend>Oktatott tantárgyak</legend>@for (o of tantargyak; track o.ertek) { <label class="jelolo"><input type="checkbox" [checked]="profil.tantargyak.includes(o.ertek)" (change)="valt(profil.tantargyak, o.ertek, $any($event.target).checked)">{{ o.nev }}</label> }</fieldset>
<div class="sor"><label>Tapasztalat (év)<input type="number" name="tapasztalat" [(ngModel)]="profil.tapasztalat" min="0" max="100" required></label><label>Nettó óradíj (Ft)<input type="number" name="oradij" [(ngModel)]="profil.oradij" min="0" max="1000000" required></label></div>
<div class="sor"><label>Oktatás formája<select name="forma" [(ngModel)]="profil.forma"><option value="online">Online</option><option value="jelenléti">Jelenléti</option><option value="mindkettő">Online és jelenléti</option></select></label><label>Város {{ profil.forma === 'online' ? '(nem kötelező)' : '' }}<input name="varos" [(ngModel)]="profil.varos" maxlength="100" [required]="profil.forma !== 'online'"></label></div>
<fieldset><legend>Kiket tanítasz?</legend>@for (o of celcsoportok; track o.ertek) { <label class="jelolo"><input type="checkbox" [checked]="profil.celcsoportok.includes(o.ertek)" (change)="valt(profil.celcsoportok, o.ertek, $any($event.target).checked)">{{ o.nev }}</label> }</fieldset>
<label>Oktatási módszerek (nem kötelező)<textarea name="modszerek" [(ngModel)]="profil.modszerek" maxlength="3000"></textarea></label>
<fieldset><legend>Felkészítési célok</legend>@for (o of celok; track o.ertek) { <label class="jelolo"><input type="checkbox" [checked]="profil.celok.includes(o.ertek)" (change)="valt(profil.celok, o.ertek, $any($event.target).checked)">{{ o.nev }}</label> }</fieldset>
<label class="jelolo"><input type="checkbox" name="publikus" [(ngModel)]="profil.publikus">Az adatlapom nyilvános</label><p>Ha nincs bejelölve, az adatlap piszkozatként csak számodra látható.</p>
<button type="submit" [disabled]="mentes() || urlap.invalid || !profil.tantargyak.length || !profil.celok.length || !profil.celcsoportok.length">{{ mentes() ? 'Mentés…' : 'Bemutatkozás mentése' }}</button></form> }
<app-tanari-media /> @if (uzenet()) { <p role="status">{{ uzenet() }}</p> } @if (hiba()) { <p class="hiba" role="alert">{{ hiba() }}</p> }</section>`})
export class TanariBemutatkozas {
 private readonly http = inject(HttpClient);
 private readonly elem: ElementRef<HTMLElement> = inject(ElementRef);
 protected readonly tantargyak = tantargyak; protected readonly celok = tanulasiCelok; protected readonly celcsoportok = celcsoportok;
 protected readonly betoltes = signal(true); protected readonly betoltesiHiba = signal(false); protected readonly mentes = signal(false); protected readonly hiba = signal(''); protected readonly uzenet = signal('');
 protected profil: TanariProfil = {tanar_id:0, megjelenitett_nev:'', rovid_bemutatkozas:'', bemutatkozas:'', tantargyak:[], tapasztalat:0, oradij:0, forma:'online', varos:'', celcsoportok:[], modszerek:'', celok:[], publikus:false};
 constructor() { this.http.get<{data:TanariProfil | null}>('/api/auth/tanari-profil').subscribe({next: ({data}) => { if(data) this.profil = data; this.betoltes.set(false); }, error: e => { this.hiba.set(fiokHibauzenet(e)); this.betoltesiHiba.set(true); this.betoltes.set(false); }}); }
 protected ugras(event: MouseEvent, cel: 'tanari-adatlap' | 'tanari-media' | 'tanari-oklevelek'): void {
  event.preventDefault();
  const cim = this.elem.nativeElement.querySelector<HTMLElement>('#' + cel);
  if (!cim) return;
  cim.scrollIntoView({block:'start'});
  cim.focus({preventScroll:true});
 }
 protected valt(lista:string[], ertek:string, kijelolt:boolean):void { const i = lista.indexOf(ertek); if(kijelolt && i < 0) lista.push(ertek); else if(!kijelolt && i >= 0) lista.splice(i,1); }
 protected ment():void { if(this.mentes()) return; this.hiba.set(''); this.uzenet.set(''); this.mentes.set(true); this.http.put('/api/auth/tanari-profil', this.profil).subscribe({next: () => {this.mentes.set(false); this.uzenet.set('A bemutatkozást elmentettük.');}, error: e => {this.mentes.set(false); this.hiba.set(fiokHibauzenet(e));}}); }
}
