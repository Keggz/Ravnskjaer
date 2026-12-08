import { getCollection } from 'astro:content';
import { hentAlle, koblingerFor, SAMLING_NAVN } from './bibliotek';
import { localUrl, translate, type Language } from './i18n';
import { penumbraCategories, penumbraUrl } from './penumbra';

export async function hentSokeindeks(lang: Language) {
  const t = (text: string) => translate(text, lang);
  const [alle, penumbra, tekster] = await Promise.all([
    hentAlle(lang),
    getCollection('penumbra', ({ data }) => !data.skjult),
    lang === 'en' ? getCollection('english') : Promise.all([
      getCollection('karakterer'), getCollection('steder'), getCollection('hendelser'), getCollection('penumbra'),
    ]).then(grupper => grupper.flat()),
  ]);
  const brodtekst = new Map(tekster.map(entry => {
    const key = entry.collection === 'english' ? entry.data.original : `${entry.collection}/${entry.id}`;
    const text = (entry.body ?? '').replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, ' ');
    return [key, text] as const;
  }));
  const bibliotek = alle.map(o => {
    const penumbraNavn = penumbra.filter(p => p.data.forbindelser.includes(o.nokkel)).map(p => t(p.data.tittel));
    const karakterType = o.samling === 'karakterer' ? (o.data.spillerkarakter ? t('Spillerkarakter') : 'NPC') : '';
    return {
      url: o.url, tittel: o.tittel, type: t(SAMLING_NAVN[o.samling]), kort: o.kort,
      emner: [o.undertekst, o.data.kapittel, o.data.tilhorighet, karakterType, ...o.merker].filter(Boolean).join(' '),
      tekst: [...koblingerFor(o.nokkel, alle).map(k => k.motpart.tittel), ...penumbraNavn, brodtekst.get(o.nokkel)].join(' '),
    };
  });
  for (const p of penumbra) {
    bibliotek.push({
      url: localUrl(penumbraUrl(p), lang), tittel: t(p.data.tittel), kort: t(p.data.kort),
      type: `Penumbra · ${t(p.data.type)}`, emner: p.data.merker.map(t).join(' '),
      tekst: [...alle.filter(o => p.data.forbindelser.includes(o.nokkel)).map(o => o.tittel), brodtekst.get('penumbra/' + p.id)].join(' '),
    });
  }
  const sider = [
    ['/karakterer', 'Folk', '', 'Spillerkarakterer'],
    ['/steder', 'Steder', '', ''],
    ['/hendelser', 'Tidslinje', 'Følg Halvdan Skrivares beretninger om Ravnskjær, år for år.', 'Ravnskjærs krønike'],
    ['/slekt', 'Slekt', 'Ættene i Ravnskjær, med familie, ekteskap og slektsbånd.', ''],
    ['/graf', 'Relasjoner', '', ''],
    ['/penumbra', 'Penumbra', 'Ånder, steder og oppdagelser på den andre siden av Ravnskjær.', ''],
    ...penumbraCategories.map(c => ['/penumbra/' + c.slug, 'Penumbra · ' + t(c.title), c.description, '']),
    ['/for-sagaen-begynner', 'Før sagaen begynner', 'Lydprologen spillerne fikk før den første spilleøkten i Ravnskjær.', 'Lydprolog'],
    ['/drommer-og-varsler', 'Drømmer og varsler', 'Drømmene og profetiene som følger Ravnskjærs fortelling.', 'Film',
      ['Jardar Jutul', 'Saia', 'Torstein', 'Asgeir', 'Stonehenge', t('Profetien ved steinsirkelen'), t('Jardars drøm')].join(' ')],
  ];
  for (const [path, title, intro, topic, text = ''] of sider) {
    bibliotek.push({ url: localUrl(path, lang), tittel: t(title), kort: t(intro), type: t('Bibliotek'), emner: t(topic), tekst: text });
  }
  return bibliotek.sort((a, b) => a.tittel.localeCompare(b.tittel, lang));
}
