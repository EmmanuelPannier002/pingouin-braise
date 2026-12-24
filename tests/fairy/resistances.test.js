import { describe, expect, it } from 'vitest';
import actions from '../../content/fairy/actions.json';
import equipements from '../../content/fairy/equipements.json';

describe('textes des résistances', () => {
  it('une résistance élémentaire chiffrée est toujours écrite en pourcentage', () => {
    const textes = [...Object.values(actions), ...Object.values(equipements)].map((x) => x.description ?? '');
    const chiffres = textes.flatMap((t) => t.match(/[+-]\d+[^.,\d]*de résistance|Résistance (?:à|au)[^.,]*[+-]\d+[^.,]*/g) ?? []);
    expect(chiffres.length).toBeGreaterThan(0);
    expect(chiffres.filter((t) => !/\d\s%/.test(t))).toEqual([]);
  });
});
