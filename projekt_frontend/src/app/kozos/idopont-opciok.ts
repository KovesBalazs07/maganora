export const tantargyak = [
    { ertek: 'matematika', nev: 'Matematika' },
    { ertek: 'fizika', nev: 'Fizika' },
    { ertek: 'kemia', nev: 'Kémia' },
    { ertek: 'informatika', nev: 'Informatika' },
    { ertek: 'magyar', nev: 'Magyar nyelv és irodalom' },
    { ertek: 'tortenelem', nev: 'Történelem' },
    { ertek: 'angol', nev: 'Angol' },
    { ertek: 'nemet', nev: 'Német' },
    { ertek: 'egyeb', nev: 'Egyéb' },
];
export const tanulasiCelok = [
    { ertek: 'felzarkoztatas', nev: 'Felzárkóztatás' },
    { ertek: 'felveteli', nev: 'Felvételi' },
    { ertek: 'erettsegi', nev: 'Érettségi' },
    { ertek: 'emelt_erettsegi', nev: 'Emelt szintű érettségi' },
    { ertek: 'vizsga', nev: 'Vizsga' },
    { ertek: 'egyetem', nev: 'Egyetemi tanulmányok' },
    { ertek: 'egyeb', nev: 'Egyéb' },
];
export function megnevezes(lista: { ertek: string; nev: string }[], ertek: string | null): string {
    return lista.find((item) => item.ertek === ertek)?.nev ?? 'Nincs megadva';
}
