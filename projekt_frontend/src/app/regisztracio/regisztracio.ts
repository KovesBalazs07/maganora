import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FiokService, RegisztraciosAdatok, fiokHibauzenet } from '../kozos/fiok.service';

@Component({
    imports: [ReactiveFormsModule, RouterLink],
    selector: 'app-regisztracio',
    templateUrl: './regisztracio.html',
})
export class Regisztracio {
    private readonly fiok = inject(FiokService);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly hiba = signal('');
    protected readonly kuldes = signal(false);
    protected igazolvany: File | null = null;
    protected vegzettseg: File | null = null;
    protected fajlValasztas(tipus: 'igazolvany' | 'vegzettseg', event: Event): void {
        this[tipus] = (event.target as HTMLInputElement).files?.[0] ?? null;
    }
    protected readonly tantargyak = [
        ['matematika', 'Matematika'],
        ['fizika', 'Fizika'],
        ['kemia', 'Kémia'],
        ['informatika', 'Informatika'],
        ['magyar', 'Magyar nyelv és irodalom'],
        ['tortenelem', 'Történelem'],
        ['angol', 'Angol'],
        ['nemet', 'Német'],
        ['egyeb', 'Egyéb'],
    ];
    protected readonly celok = [
        ['felzarkoztatas', 'Felzárkóztatás és gyakorlás'],
        ['felveteli', 'Felvételi'],
        ['erettsegi', 'Érettségi'],
        ['emelt_erettsegi', 'Emelt szintű érettségi'],
        ['egyetem', 'Egyetemi tanulmányok'],
        ['egyeb', 'Egyéb'],
    ];
    protected readonly urlap = inject(NonNullableFormBuilder).group({
        nev: ['', [Validators.required, Validators.maxLength(100)]],
        email: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
        jelszo: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]],
        szerepkor: ['', Validators.required],
        tantargy: [[] as string[], Validators.required],
        tanulasi_cel: [[] as string[]],
        tapasztalat_leiras: ['', Validators.maxLength(1000)],
    });

    protected valasztas(mezo: 'tantargy' | 'tanulasi_cel', ertek: string, kivalasztva: boolean): void {
        const control = this.urlap.controls[mezo];
        control.setValue(
            kivalasztva ? control.value.includes(ertek) ? control.value : [...control.value, ertek] : control.value.filter((item) => item !== ertek),
        );
    }

    protected regisztral(): void {
        if (this.kuldes()) return;
        const { nev, email, jelszo, szerepkor, tantargy, tanulasi_cel, tapasztalat_leiras } =
            this.urlap.getRawValue();
        const hianyzikDiakCel = szerepkor === 'diak' && !tanulasi_cel.length;
        const hianyzikTanariAdat =
            szerepkor === 'tanar' && (!tapasztalat_leiras.trim() || !this.igazolvany || !this.vegzettseg);
        if (this.urlap.invalid || !nev.trim() || hianyzikDiakCel || hianyzikTanariAdat) {
            this.hiba.set(
                'Töltsd ki a kötelező mezőket, tanári jelentkezésnél csatold mindkét dokumentumot.',
            );
            return;
        }

        this.hiba.set('');
        this.kuldes.set(true);
        const adatok: RegisztraciosAdatok = { nev, email, jelszo, szerepkor, tantargy };
        if (szerepkor === 'diak') {
            adatok.tanulasi_cel = tanulasi_cel;
        } else {
            adatok.tapasztalat_leiras = tapasztalat_leiras.trim();
            adatok.igazolvany = this.igazolvany ?? undefined;
            adatok.vegzettseg = this.vegzettseg ?? undefined;
        }
        this.fiok.regisztracio(adatok).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: () => {
                this.fiok.bejelentkezes(email, jelszo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
                    next: () => {
                        this.kuldes.set(false);
                        void this.router.navigate([szerepkor === 'tanar' ? '/profil' : '/fooldal']);
                    },
                    error: () => {
                        this.kuldes.set(false);
                        this.hiba.set('A regisztráció sikerült, de a bejelentkezés nem. Jelentkezz be a létrehozott fiókoddal.');
                    },
                });
            },
            error: (hiba: unknown) => {
                this.kuldes.set(false);
                this.hiba.set(fiokHibauzenet(hiba));
            },
        });
    }
}
