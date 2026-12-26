import { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { FiokService } from './kozos/fiok.service';
import { Fooldal } from './fooldal/fooldal';
import { Naptar } from './naptar/naptar';
import { Tanarok } from './tanarok/tanarok';
import { Bejelentkezes } from './bejelentkezes/bejelentkezes';
import { Regisztracio } from './regisztracio/regisztracio';
import { Chat } from './chat/chat';
import { Profil } from './profil/profil';
import { AdminJelentkezesek } from './admin-jelentkezesek/admin-jelentkezesek';

const csakKijelentkezve = () => {
    const fiok = inject(FiokService);
    const router = inject(Router);
    return fiok.allapotBetoltese().pipe(
        map(() => (fiok.fiok() ? router.createUrlTree(['/fooldal']) : true)),
        catchError(() => of(router.createUrlTree(['/fooldal']))),
    );
};

const csakAdmin = () => {
    const fiok = inject(FiokService);
    const router = inject(Router);
    return fiok.profil().pipe(
        map(({ data }) => (data.admin ? true : router.createUrlTree(['/fooldal']))),
        catchError(() => of(router.createUrlTree(['/fooldal']))),
    );
};

export const routes: Routes = [
    { path: '', redirectTo: 'fooldal', pathMatch: 'full' },
    { path: 'fooldal', component: Fooldal },
    { path: 'bejelentkezes', canActivate: [csakKijelentkezve], component: Bejelentkezes },
    { path: 'regisztracio', canActivate: [csakKijelentkezve], component: Regisztracio },
    { path: 'naptar', component: Naptar },
    { path: 'tanarok', component: Tanarok },
    { path: 'tanarok/:id', component: Tanarok },
    { path: 'uzenetek', component: Chat },
    { path: 'profil', component: Profil },
    { path: 'admin/jelentkezesek', canActivate: [csakAdmin], component: AdminJelentkezesek },
];
