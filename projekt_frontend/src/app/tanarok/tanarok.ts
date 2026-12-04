import { Component, ElementRef, OnDestroy, ViewChild, afterEveryRender, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink, Scroll } from '@angular/router';
import { TanariProfil, tantargyak, tanulasiCelok, celcsoportok, listaNevek, formaNeve, oradijSzoveg } from '../tanari-profil';
import { FiokService } from '../fiok.service';
import { FoglalhatosagiIdopont, foglalhato } from '../foglalhatosag';

interface Media { id:number; tipus:string; cim:string; leiras:string; sorrend:number; }
interface KeresoAllapot { nev:string; tantargy:string; forma:string; cel:string; maxAr:number|null; tovabbiNyitva:boolean; tanarId:number; scrollY:number; kartyaY:number; }

@Component({ selector:'app-tanarok', imports:[FormsModule, RouterLink], templateUrl:'./tanarok.html', styleUrls:['./tanarok.css', './nyilvanos-profil.css'] })
export class Tanarok implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly fiok = inject(FiokService);
  private readonly router = inject(Router);
  private readonly elem: ElementRef<HTMLElement> = inject(ElementRef);
  private visszaallitando: KeresoAllapot | null = null;
  private frame: number | null = null;
  private routerGorgetesKesz = false;
  private readonly routerEsemenyek = this.router.events.subscribe(esemeny => {
    if (esemeny instanceof Scroll && this.visszaallitando) { this.routerGorgetesKesz = true; this.visszaallitasUtemezese(); }
  });
  private readonly megszakit = () => this.visszaallitasMegszakitasa();
  protected visszaAllapot: { mentoraKereso: KeresoAllapot } | undefined;
  protected readonly profilkepFelirat = ' profilképe';
  protected readonly tantargyak = tantargyak;
  protected readonly tanulasiCelok = tanulasiCelok;
  protected readonly celcsoportok = celcsoportok;
  protected readonly listaNevek = listaNevek;
  protected readonly formaNeve = formaNeve;
  protected readonly oradijSzoveg = oradijSzoveg;
  protected readonly media = signal<Media[]>([]);
  protected readonly mediaHiba = signal(false);
  protected readonly kivalasztottOklevel = signal<Media | null>(null);
  protected readonly oklevelNagyitva = signal(false);
  protected readonly oklevelKepHiba = signal(false);
  @ViewChild('oklevelDialog') private oklevelDialog?: ElementRef<HTMLDialogElement>;
  private oklevelNyito: HTMLElement | null = null;
  private korabbiOverflow: { body:string; html:string } | null = null;
  protected readonly profilok = signal<TanariProfil[]>([]);
  protected readonly adatlap = signal<TanariProfil | null>(null);
  protected readonly idopontElozetes = signal<string | null>(null);
  protected readonly betoltes = signal(true);
  protected readonly hiba = signal('');
  protected reszletek = false;
  protected tovabbiNyitva = false;
  protected nev = ''; protected tantargy = ''; protected forma = ''; protected cel = ''; protected maxAr: number | null = null;
  constructor() {
    afterEveryRender(() => this.visszaallitasUtemezese());
    effect(onCleanup => {
      const profil = this.adatlap(); const fiok = this.fiok.fiok();
      this.idopontElozetes.set(null);
      if (!profil || fiok?.szerepkor !== 'diak') return;
      const kezdet = new Date(); const veg = new Date(kezdet.getFullYear(), kezdet.getMonth(), kezdet.getDate() + 13);
      const datumKulcs = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      const tol = datumKulcs(kezdet), ig = datumKulcs(veg);
      const keres = this.http.get<{data:{szerepkor:string;idopontok:FoglalhatosagiIdopont[]}}>('/api/auth/naptar', {params:{tol,ig}}).subscribe({
        next: ({data}) => {
          if (data?.szerepkor !== 'diak' || !Array.isArray(data.idopontok)) return;
          const helyes = (i: FoglalhatosagiIdopont) => {
            if (!i || !Number.isInteger(i.id) || i.id < 1 || typeof i.datum !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(i.datum) || i.datum < tol || i.datum > ig || !Number.isInteger(i.tanar_id) || !(i.diak_id === null || Number.isInteger(i.diak_id)) || ![0,1].includes(i.jovobeli)) return false;
            const ido = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
            const [ev,ho,nap] = i.datum.split('-').map(Number); const d = new Date(ev,ho-1,nap);
            return datumKulcs(d) === i.datum && typeof i.kezdete === 'string' && typeof i.vege === 'string' && ido.test(i.kezdete) && ido.test(i.vege) && i.kezdete < i.vege;
          };
          if (!data.idopontok.every(helyes)) return;
          const elso = data.idopontok.filter(i => i.tanar_id === profil.tanar_id && foglalhato(i,data.idopontok)).sort((a,b) => a.datum.localeCompare(b.datum) || a.kezdete.localeCompare(b.kezdete))[0];
          if (!elso) return;
          const [ev,ho,nap] = elso.datum.split('-').map(Number);
          const szoveg = new Intl.DateTimeFormat('hu-HU',{dateStyle:'long'}).format(new Date(ev,ho-1,nap));
          this.idopontElozetes.set(`${szoveg} · ${elso.kezdete.slice(0,5)}–${elso.vege.slice(0,5)}`);
        }, error: () => {},
      });
      onCleanup(() => keres.unsubscribe());
    });
    const navigacio = this.router.getCurrentNavigation();
    const allapot = (navigacio?.trigger === 'popstate' ? history.state : navigacio?.extras.state)?.['mentoraKereso'] as KeresoAllapot | undefined;
    const elozoUrl = navigacio?.previousNavigation?.finalUrl?.toString() ?? '';
    this.route.paramMap.subscribe(params => {
      const id = params.get('id'); this.media.set([]); this.mediaHiba.set(false); this.reszletek = id !== null; this.betoltes.set(true); this.hiba.set(''); this.adatlap.set(null);
      if (!id) {
        if (allapot && /^\/tanarok\/\d+(?:[?#]|$)/.test(elozoUrl) && Number.isSafeInteger(allapot.tanarId)) {
          this.nev = allapot.nev; this.tantargy = allapot.tantargy; this.forma = allapot.forma; this.cel = allapot.cel; this.maxAr = allapot.maxAr; this.tovabbiNyitva = allapot.tovabbiNyitva;
          this.visszaallitando = allapot;
          for (const esemeny of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(esemeny, this.megszakit, { passive: true });
        }
        this.tanarokBetoltese(); return;
      }
      if (allapot && Number(id) === allapot.tanarId) this.visszaAllapot = { mentoraKereso: allapot };
      const url = id ? '/api/tanarok/' + encodeURIComponent(id) : '/api/tanarok';
      this.http.get<{data: TanariProfil | TanariProfil[]}>(url).subscribe({
        next: ({data}) => { if (Array.isArray(data)) this.profilok.set(data); else { this.adatlap.set(data); this.http.get<{data:Media[]}>('/api/tanarok/' + data.tanar_id + '/media').subscribe({next: r => this.media.set(r.data), error: () => this.mediaHiba.set(true)}); } this.betoltes.set(false); },
        error: () => { this.hiba.set(id ? 'Az adatlap nem található vagy nem nyilvános.' : 'A tanárok listáját nem sikerült betölteni.'); this.betoltes.set(false); },
      });
    });
  }
  protected tanarokBetoltese(): void {
    this.betoltes.set(true);
    this.hiba.set('');
    this.http.get<{data: TanariProfil[]}>('/api/tanarok').subscribe({
      next: ({data}) => { this.profilok.set(data); this.betoltes.set(false); },
      error: () => { this.hiba.set('Nem sikerült betölteni a tanárokat.'); this.betoltes.set(false); },
    });
  }
  protected get vanSzuro(): boolean {
    return !!(this.nev.trim() || this.tantargy || this.forma || this.cel || this.maxAr != null);
  }
  protected get tovabbiSzurokSzama(): number {
    return [!!this.nev.trim(), !!this.forma, !!this.cel, this.maxAr != null].filter(Boolean).length;
  }
  protected szurokTorlese(): void {
    this.nev = ''; this.tantargy = ''; this.forma = ''; this.cel = ''; this.maxAr = null;
    this.visszaallitasMegszakitasa();
    const { mentoraKereso, ...tobbi } = history.state ?? {};
    history.replaceState(tobbi, '');
  }
  protected profilMegnyit(event: MouseEvent, tanarId: number): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const kartya = (event.currentTarget as HTMLElement).closest('.kartya');
    const allapot: KeresoAllapot = { nev:this.nev, tantargy:this.tantargy, forma:this.forma, cel:this.cel, maxAr:this.maxAr, tovabbiNyitva:this.tovabbiNyitva, tanarId, scrollY:window.scrollY, kartyaY:kartya?.getBoundingClientRect().top ?? 0 };
    history.replaceState({ ...history.state, mentoraKereso: allapot }, '');
    void this.router.navigate(['/tanarok', tanarId], { state: { mentoraKereso: allapot } });
  }
  private visszaallitasUtemezese(): void {
    if (!this.routerGorgetesKesz || !this.visszaallitando || this.betoltes() || this.hiba() || this.frame !== null) return;
    this.frame = requestAnimationFrame(() => {
      const allapot = this.visszaallitando;
      if (!allapot) return;
      const kartya = this.elem.nativeElement.querySelector<HTMLElement>(`.kartya[data-tanar-id="${allapot.tanarId}"]`);
      const kartyaY = Math.max(0, Math.min(allapot.kartyaY, window.innerHeight * .5));
      const cel = kartya ? window.scrollY + kartya.getBoundingClientRect().top - kartyaY : allapot.scrollY;
      window.scrollTo({ top: Math.max(0, cel), behavior:'instant' });
      this.visszaallitasMegszakitasa();
    });
  }
  private visszaallitasMegszakitasa(): void {
    this.visszaallitando = null;
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    for (const esemeny of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.removeEventListener(esemeny, this.megszakit);
  }
  protected okleveletNyit(oklevel: Media, event: MouseEvent): void {
    const dialog = this.oklevelDialog?.nativeElement;
    if (!dialog || dialog.open) return;
    this.oklevelNyito = event.currentTarget as HTMLElement;
    this.kivalasztottOklevel.set(oklevel); this.oklevelNagyitva.set(false); this.oklevelKepHiba.set(false);
    this.korabbiOverflow = { body:document.body.style.overflow, html:document.documentElement.style.overflow };
    document.body.style.overflow = 'hidden'; document.documentElement.style.overflow = 'hidden';
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('.oklevel-bezaras')?.focus();
  }
  protected okleveletBezar(): void { this.oklevelDialog?.nativeElement.close(); }
  protected oklevelKepHibas(): void {
    if (document.activeElement?.classList.contains('oklevel-kepkeret')) this.oklevelDialog?.nativeElement.querySelector<HTMLButtonElement>('.oklevel-bezaras')?.focus();
    this.oklevelKepHiba.set(true);
  }
  protected oklevelBezarva(): void {
    if (this.korabbiOverflow) {
      document.body.style.overflow = this.korabbiOverflow.body; document.documentElement.style.overflow = this.korabbiOverflow.html;
      this.korabbiOverflow = null;
    }
    this.kivalasztottOklevel.set(null); this.oklevelNyito?.focus(); this.oklevelNyito = null;
  }
  protected oklevelTab(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const dialog = this.oklevelDialog?.nativeElement;
    const elemek = Array.from(dialog?.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]') ?? []);
    if (!elemek.length) return;
    const elso = elemek[0], utolso = elemek[elemek.length - 1];
    if (event.shiftKey && document.activeElement === elso) { event.preventDefault(); utolso.focus(); }
    else if (!event.shiftKey && document.activeElement === utolso) { event.preventDefault(); elso.focus(); }
  }
  ngOnDestroy(): void { this.visszaallitasMegszakitasa(); this.routerEsemenyek.unsubscribe(); if (this.korabbiOverflow) this.oklevelBezarva(); }
  protected readonly video = () => this.media().find(m => m.tipus === 'video');
  protected readonly oklevelek = () => this.media().filter(m => m.tipus === 'oklevel');
  protected mediaUrl(id:number): string { return '/api/media/' + id; }
  protected get talalatok(): TanariProfil[] {
    const nev = this.nev.trim().toLocaleLowerCase('hu');
    return this.profilok().filter(p => p.megjelenitett_nev.toLocaleLowerCase('hu').includes(nev) && (!this.tantargy || p.tantargyak.includes(this.tantargy)) && (!this.forma || p.forma === this.forma || p.forma === 'mindkettő') && (!this.cel || p.celok.includes(this.cel)) && (this.maxAr === null || this.maxAr === undefined || p.oradij <= this.maxAr));
  }
  protected kezdoBetuk(nev: string): string { return nev.trim().split(/\s+/).slice(0,2).map(s => s.charAt(0).toLocaleUpperCase('hu')).join(''); }
}
