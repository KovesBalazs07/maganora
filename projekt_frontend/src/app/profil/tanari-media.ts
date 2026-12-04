import { Component, OnDestroy, inject, signal } from '@angular/core';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { fiokHibauzenet } from '../fiok.service';
interface Media {id:number; tipus:string; cim:string; leiras:string; sorrend:number;}
@Component({selector:'app-tanari-media', imports:[FormsModule], styleUrl:'./tanari-media.css', template:`
<section class="media">
 @if (betoltes()) { <p role="status">Fájlok betöltése…</p> }
 @if (hiba()) { <p class="hiba" role="alert">{{ hiba() }}</p> }
 @if (uzenet()) { <p role="status">{{ uzenet() }}</p> }
 @if (folyamat() !== null) { <p role="status">Feltöltés: {{ folyamat() }}%</p><progress [value]="folyamat()" max="100"></progress> }
 <section><h3 id="tanari-media" tabindex="-1">Profilkép</h3><p>JPEG, PNG vagy WebP; legfeljebb 5 MB.</p>
 @if (kepElonezet) { <img class="avatar" [src]="kepElonezet" alt="Kiválasztott profilkép előnézete"> }
 @else if (kep(); as m) { <img class="avatar" [src]="url(m.id)" alt="Jelenlegi profilkép"> }
 <label>Profilkép kiválasztása<input type="file" accept="image/jpeg,image/png,image/webp" (change)="valaszt($event,'profilkep')"></label>
 <button type="button" (click)="feltolt('profilkep')" [disabled]="!kepFajl || elfoglalt()">Profilkép feltöltése</button>
 @if (kep(); as m) { <button type="button" class="masodlagos" (click)="torles(m)" [disabled]="elfoglalt()">Profilkép törlése</button> }</section>
 <section><h3>Bemutatkozó videó</h3><p>MP4 vagy WebM; legfeljebb 100 MB.</p>
 @if (video(); as m) { <video controls preload="metadata" [src]="url(m.id)"></video> }
 <label>Videó kiválasztása<input type="file" accept="video/mp4,video/webm" (change)="valaszt($event,'video')"></label>
 <button type="button" (click)="feltolt('video')" [disabled]="!videoFajl || elfoglalt()">Videó feltöltése</button>
 @if (video(); as m) { <button type="button" class="masodlagos" (click)="torles(m)" [disabled]="elfoglalt()">Videó törlése</button> }</section>
 <section><h3 id="tanari-oklevelek" tabindex="-1">Végzettségek és oklevelek</h3><p>Legfeljebb 10 kép; JPEG, PNG vagy WebP, képenként legfeljebb 10 MB.</p>
 <p class="figyelmeztetes">Feltöltés előtt takard ki vagy távolítsd el a személyes azonosítókat, a lakcímet és minden egyéb szükségtelen személyes adatot. A közzétett dokumentumot mások is láthatják.</p>
 <label>Oklevél címe<input [(ngModel)]="ujCim" maxlength="150"></label><label>Rövid leírás (nem kötelező)<textarea [(ngModel)]="ujLeiras" maxlength="500"></textarea></label>
 <label>Oklevél képe<input type="file" accept="image/jpeg,image/png,image/webp" (change)="valaszt($event,'oklevel')"></label>
 @if (oklevelElonezet) { <img class="oklevelkep" [src]="oklevelElonezet" alt="Kiválasztott oklevél előnézete"> }
 <label class="jelolo"><input type="checkbox" [(ngModel)]="engedely"> Jogosult vagyok a dokumentum közzétételére.</label>
 <button type="button" (click)="feltolt('oklevel')" [disabled]="!oklevelFajl || !ujCim.trim() || !engedely || elfoglalt() || oklevelek().length >= 10">Oklevél hozzáadása</button>
 <div class="galeria">@for (m of oklevelek(); track m.id) { <article><a [href]="url(m.id)" target="_blank" rel="noopener"><img class="oklevelkep" [src]="url(m.id)" [alt]="m.cim"></a><label>Cím<input [(ngModel)]="m.cim" maxlength="150"></label><label>Leírás<textarea [(ngModel)]="m.leiras" maxlength="500"></textarea></label><label>Sorrend<input type="number" min="0" max="10000" [(ngModel)]="m.sorrend"></label><button type="button" (click)="frissit(m)" [disabled]="elfoglalt()">Adatok mentése</button><button type="button" class="masodlagos" (click)="torles(m)" [disabled]="elfoglalt()">Törlés</button></article> }</div>
 </section>
</section>`})
export class TanariMedia implements OnDestroy {
 private readonly http = inject(HttpClient);
 protected readonly lista = signal<Media[]>([]); protected readonly betoltes = signal(true); protected readonly elfoglalt = signal(false); protected readonly hiba = signal(''); protected readonly uzenet = signal(''); protected readonly folyamat = signal<number|null>(null);
 protected readonly kep = () => this.lista().find(m=>m.tipus === 'profilkep'); protected readonly video = () => this.lista().find(m=>m.tipus === 'video'); protected readonly oklevelek = () => this.lista().filter(m=>m.tipus === 'oklevel');
 protected kepFajl:File|null = null; protected videoFajl:File|null = null; protected oklevelFajl:File|null = null; protected kepElonezet = ''; protected oklevelElonezet = ''; protected ujCim = ''; protected ujLeiras = ''; protected engedely = false;
 constructor(){this.betolt();} protected url(id:number):string{return '/api/auth/media/'+id;}
 private betolt():void {this.http.get<{data:Media[]}>('/api/auth/media').subscribe({next:r=>{this.lista.set(r.data);this.betoltes.set(false);},error:e=>{this.hiba.set(fiokHibauzenet(e));this.betoltes.set(false);}});}
 protected valaszt(event:Event, tipus:string):void {const file=(event.target as HTMLInputElement).files?.[0] || null; this.hiba.set(''); if(tipus === 'profilkep'){if(this.kepElonezet)URL.revokeObjectURL(this.kepElonezet);this.kepFajl=file;this.kepElonezet=file?URL.createObjectURL(file):'';} else if(tipus === 'video') this.videoFajl=file; else {if(this.oklevelElonezet)URL.revokeObjectURL(this.oklevelElonezet);this.oklevelFajl=file;this.oklevelElonezet=file?URL.createObjectURL(file):'';}}
 protected feltolt(tipus:string):void {const fajl=tipus==='profilkep'?this.kepFajl:tipus==='video'?this.videoFajl:this.oklevelFajl;if(!fajl||this.elfoglalt())return;const limit=tipus==='profilkep'?5:tipus==='video'?100:10;if(fajl.size>limit*1024*1024){this.hiba.set('A fájl meghaladja a megengedett méretet.');return;}const adat=new FormData();adat.append('fajl',fajl);if(tipus==='oklevel'){adat.append('cim',this.ujCim);adat.append('leiras',this.ujLeiras);adat.append('jovahagyas',String(this.engedely));}this.hiba.set('');this.uzenet.set('');this.elfoglalt.set(true);this.folyamat.set(0);this.http.post('/api/auth/media/'+tipus,adat,{observe:'events',reportProgress:true}).subscribe({next:e=>{if(e.type===HttpEventType.UploadProgress && e.total)this.folyamat.set(Math.round(e.loaded/e.total*100));if(e.type===HttpEventType.Response){this.elfoglalt.set(false);this.folyamat.set(null);this.uzenet.set('A fájlt feltöltöttük.');if(tipus==='oklevel'){this.ujCim='';this.ujLeiras='';this.engedely=false;this.oklevelFajl=null;if(this.oklevelElonezet)URL.revokeObjectURL(this.oklevelElonezet);this.oklevelElonezet='';}if(tipus==='profilkep'){this.kepFajl=null;if(this.kepElonezet)URL.revokeObjectURL(this.kepElonezet);this.kepElonezet='';}if(tipus==='video')this.videoFajl=null;this.betolt();}},error:e=>{this.elfoglalt.set(false);this.folyamat.set(null);this.hiba.set(fiokHibauzenet(e));}});}
 protected torles(m:Media):void {if(!window.confirm('Biztosan véglegesen törlöd ezt a fájlt?'))return;this.elfoglalt.set(true);this.http.delete(this.url(m.id)).subscribe({next:()=>{this.elfoglalt.set(false);this.uzenet.set('A fájlt töröltük.');this.betolt();},error:e=>{this.elfoglalt.set(false);this.hiba.set(fiokHibauzenet(e));}});}
 protected frissit(m:Media):void {this.elfoglalt.set(true);this.http.put(this.url(m.id),{cim:m.cim,leiras:m.leiras,sorrend:Number(m.sorrend)}).subscribe({next:()=>{this.elfoglalt.set(false);this.uzenet.set('Az adatokat elmentettük.');this.betolt();},error:e=>{this.elfoglalt.set(false);this.hiba.set(fiokHibauzenet(e));}});}
 ngOnDestroy():void {if(this.kepElonezet)URL.revokeObjectURL(this.kepElonezet);if(this.oklevelElonezet)URL.revokeObjectURL(this.oklevelElonezet);}
}
