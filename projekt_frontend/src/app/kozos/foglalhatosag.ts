export interface FoglalhatosagiIdopont {
    id: number;
    datum: string;
    kezdete: string;
    vege: string;
    diak_id: number | null;
    jovobeli: number;
    tanar_id: number;
}

export function foglalhato(idopont: FoglalhatosagiIdopont, osszes: FoglalhatosagiIdopont[]): boolean {
    const masodperc = (ido: string): number => {
        const reszek = ido.split(':');
        const ora = Number(reszek[0] ?? 0);
        const perc = Number(reszek[1] ?? 0);
        const mp = Number(reszek[2] ?? 0);
        return ora * 3600 + perc * 60 + mp;
    };
    if (idopont.diak_id !== null || !idopont.jovobeli) {
        return false;
    }

    for (const foglalas of osszes) {
        if (foglalas.diak_id === null || foglalas.datum !== idopont.datum) {
            continue;
        }
        const atfediKezdetet = masodperc(foglalas.kezdete) < masodperc(idopont.vege);
        if (atfediKezdetet && masodperc(foglalas.vege) > masodperc(idopont.kezdete)) {
            return false;
        }
    }
    return true;
}
