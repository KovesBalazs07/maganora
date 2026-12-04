export interface FoglalhatosagiIdopont {
  id: number; datum: string; kezdete: string; vege: string; diak_id: number | null; jovobeli: number; tanar_id: number;
}

export function foglalhato(idopont: FoglalhatosagiIdopont, osszes: FoglalhatosagiIdopont[]): boolean {
  const masodperc = (ido: string): number => {
    const [ora = 0, perc = 0, mp = 0] = ido.split(':').map(Number);
    return ora * 3600 + perc * 60 + mp;
  };
  return idopont.diak_id === null && !!idopont.jovobeli && !osszes.some(f =>
    f.diak_id !== null && f.datum === idopont.datum &&
    masodperc(f.kezdete) < masodperc(idopont.vege) && masodperc(f.vege) > masodperc(idopont.kezdete),
  );
}
