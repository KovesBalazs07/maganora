import { Component, DestroyRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FiokService, fiokHibauzenet } from '../kozos/fiok.service';

@Component({
    imports: [ReactiveFormsModule, RouterLink],
    selector: 'app-bejelentkezes',
    templateUrl: './bejelentkezes.html',
})
export class Bejelentkezes {
    private readonly fiok = inject(FiokService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly hiba = signal('');
    protected readonly kuldes = signal(false);
    protected readonly urlap = inject(NonNullableFormBuilder).group({
        email: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
        jelszo: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]],
    });

    protected belepes(): void {
        if (this.kuldes()) return;
        if (this.urlap.invalid) {
            this.hiba.set('Adj meg érvényes e-mail-címet és 8–128 karakteres jelszót.');
            return;
        }

        this.hiba.set('');
        this.kuldes.set(true);
        const { email, jelszo } = this.urlap.getRawValue();
        const rawTanar = this.route.snapshot.queryParamMap.get('tanar');
        const tanar =
            rawTanar && /^[1-9]\d{0,9}$/.test(rawTanar) && Number(rawTanar) <= 2147483647
                ? Number(rawTanar)
                : null;
        const rawHonap = this.route.snapshot.queryParamMap.get('honap');
        const honap = rawHonap && /^(?:[1-9]\d{3})-(?:0[1-9]|1[0-2])$/.test(rawHonap) ? rawHonap : null;
        const tovabblepes = (profil: { data: { szerepkor?: string | null; jelentkezes_allapot?: string | null } }) => {
            this.kuldes.set(false);
            if (tanar && profil.data.szerepkor === 'diak') {
                void this.router.navigate(['/naptar'], {
                    queryParams: { tanar, ...(honap ? { honap } : {}) },
                });
            } else if (profil.data.jelentkezes_allapot) {
                void this.router.navigate(['/profil']);
            } else {
                void this.router.navigate(['/fooldal']);
            }
        };
        const hibakezeles = (hiba: unknown) => {
            this.kuldes.set(false);
            if (hiba instanceof HttpErrorResponse && (hiba.status === 0 || hiba.status >= 500)) {
                this.hiba.set('A bejelentkezés most nem érhető el. Kérjük, próbáld újra később.');
            } else {
                this.hiba.set(fiokHibauzenet(hiba));
            }
        };

        this.fiok.bejelentkezes(email, jelszo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (valasz) => {
                if (!tanar) {
                    tovabblepes(valasz);
                    return;
                }
                this.fiok.profil().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
                    next: tovabblepes,
                    error: hibakezeles,
                });
            },
            error: hibakezeles,
        });
    }
}
