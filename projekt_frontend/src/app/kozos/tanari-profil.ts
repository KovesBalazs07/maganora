import { tantargyak, tanulasiCelok, megnevezes } from './idopont-opciok';
export { tantargyak, tanulasiCelok, megnevezes };
export const celcsoportok = [
    { ertek: 'altalanos', nev: 'Általános iskolások' },
    { ertek: 'kozepiskolas', nev: 'Középiskolások' },
    { ertek: 'egyetemista', nev: 'Egyetemisták' },
    { ertek: 'felnott', nev: 'Felnőttek' },
];
export interface TanariProfil {
    profilkep_id?: number | null;
    tanar_id: number;
    megjelenitett_nev: string;
    rovid_bemutatkozas: string;
    bemutatkozas: string;
    tantargyak: string[];
    tapasztalat: number;
    oradij: number;
    forma: 'online' | 'jelenléti' | 'mindkettő';
    varos: string;
    celcsoportok: string[];
    modszerek: string;
    celok: string[];
    publikus: boolean;
}
export interface Media {
    id: number;
    tipus: string;
    cim: string;
    leiras: string;
    sorrend: number;
}
export function listaNevek(lista: { ertek: string; nev: string }[], ertekek: string[]): string {
    return ertekek.map((x) => megnevezes(lista, x)).join(', ');
}
export function formaNeve(forma: string): string {
    return forma === 'mindkettő' ? 'Online és jelenléti' : forma === 'online' ? 'Online' : 'Jelenléti';
}
export function oradijSzoveg(osszeg: number | null | undefined): string {
    return osszeg == null
        ? ' Ft / óra'
        : `${String(osszeg).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')} Ft / óra (nettó)`;
}
