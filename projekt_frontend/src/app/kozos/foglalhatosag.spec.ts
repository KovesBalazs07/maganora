import { foglalhato, FoglalhatosagiIdopont } from './foglalhatosag';

describe('Időpont foglalhatósága', () => {
    const szabad: FoglalhatosagiIdopont = {
        id: 1,
        datum: '2030-05-10',
        kezdete: '10:00:00',
        vege: '11:00:00',
        diak_id: null,
        jovobeli: 1,
        tanar_id: 1,
    };

    it('szabad, jövőbeli időpontot ütközés nélkül foglalhatónak tekint', () => {
        expect(foglalhato(szabad, [szabad])).toBe(true);
    });

    it('foglalt vagy már elmúlt időpontot nem enged foglalni', () => {
        expect(foglalhato({ ...szabad, diak_id: 2 }, [])).toBe(false);
        expect(foglalhato({ ...szabad, jovobeli: 0 }, [])).toBe(false);
    });

    it('a részben átfedő foglalást ütközésnek tekinti', () => {
        const masik = { ...szabad, id: 2, diak_id: 2, kezdete: '10:30:00', vege: '11:30:00' };
        expect(foglalhato(szabad, [masik])).toBe(false);
    });

    it('az érintkező és más napi időpont nem ütközik', () => {
        const mellette = { ...szabad, id: 2, diak_id: 2, kezdete: '11:00:00', vege: '12:00:00' };
        const masnap = { ...szabad, id: 3, diak_id: 2, datum: '2030-05-11' };
        expect(foglalhato(szabad, [mellette, masnap])).toBe(true);
    });
});
