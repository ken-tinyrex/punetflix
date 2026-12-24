// Every film here is openly licensed or in the public domain, streamed from the Internet Archive.
const archive = (path) => encodeURI(`https://archive.org/download/${path}`);
const art = (name) => `${import.meta.env.BASE_URL}art/${name}.jpg`;

const film = (id, title, year, minutes, genre, credit, blurb, src, hero) => ({
  id, title, year, minutes, genre, credit, blurb,
  src: archive(src),
  card: art(id),
  // focus: which part of the wide still stays visible when it is cropped (0 = left, 1 = right).
  hero: hero && { image: art(`${id}-hero`), ...hero },
});

export const films = [
  film('spring', 'Spring', 2019, 8, 'Fantasy', '© Blender Foundation, CC BY 4.0',
    'A shepherd girl and her dog face ancient spirits to keep the seasons turning.',
    'springopenmovie/springopenmovie.mp4', { focus: 0.52 }),
  film('sintel', 'Sintel', 2010, 15, 'Fantasy', '© Blender Foundation, CC BY 3.0',
    'A lone traveller crosses a brutal world to find the baby dragon she once saved.',
    'Sintel/sintel-2048-stereo.mp4', { focus: 0.66 }),
  film('cosmos', 'Cosmos Laundromat', 2015, 12, 'Sci-fi', '© Blender Foundation, CC BY 4.0',
    'On a desolate island, a despairing sheep meets a salesman who offers him any life he likes.',
    'CosmosLaundromatFirstCycle/Cosmos Laundromat - First Cycle (1080p).mp4', { focus: 0.68 }),
  film('tears', 'Tears of Steel', 2012, 12, 'Sci-fi', '© Blender Foundation, CC BY 3.0',
    'Warriors and scientists regroup in Amsterdam to undo the breakup that brought on the robots.',
    'Tears-of-Steel/tears_of_steel_1080p.mp4'),
  film('llama2', 'Caminandes: Gran Dillama', 2013, 2, 'Comedy', '© Blender Foundation, CC BY 3.0',
    'Koro the llama wants what is on the other side of an electric fence.',
    'Caminandes2GranDillama/02_gran_dillama_1080p.mp4', { focus: 0.42 }),
  film('bunny', 'Big Buck Bunny', 2008, 10, 'Comedy', '© Blender Foundation, CC BY 3.0',
    'A gentle giant of a rabbit finally loses patience with three bullying rodents.',
    'BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4'),
  film('elephants', 'Elephants Dream', 2006, 11, 'Sci-fi', '© Blender Foundation, CC BY 3.0',
    'Two men wander the inside of an enormous machine and cannot agree on what it is.',
    'ElephantsDream/ed_hd.mp4'),
  film('llama1', 'Caminandes: Llama Drama', 2013, 2, 'Comedy', '© Blender Foundation, CC BY 3.0',
    'All Koro has to do is cross one empty road in Patagonia.',
    'Caminandes1LlamaDrama/01_llama_drama_1080p.mp4'),
  film('llama3', 'Caminandes: Llamigos', 2016, 3, 'Comedy', '© Blender Foundation, CC BY 3.0',
    'Winter bites, berries are scarce, and Koro has a penguin for competition.',
    'CaminandesLlamigos/Caminandes_ Llamigos-1080p.mp4'),
  film('moon', 'A Trip to the Moon', 1902, 11, 'Sci-fi', 'Georges Méliès, 1902',
    'Astronomers fire themselves out of a cannon and land in the eye of the Moon.',
    'ATripToTheMoon20Fps/TripToTheMoon20Fps.mp4'),
  film('nosferatu', 'Nosferatu', 1922, 92, 'Horror', 'F. W. Murnau, public domain',
    'An estate agent travels to the Carpathians to sell a house. His client sleeps in a coffin.',
    'Nosferatu1922/Nosferatu.mp4'),
  film('sherlock', 'Sherlock Jr.', 1924, 45, 'Comedy', 'Buster Keaton, public domain',
    'A projectionist dreams himself into the film he is showing and becomes its great detective.',
    'sherlockjr1924_201909/Sherlock Jr. - Buster Keaton (1924) HD [720p].mp4'),
  film('friday', 'His Girl Friday', 1940, 92, 'Comedy', 'Howard Hawks, public domain',
    'An editor has one day to stop his star reporter, and ex-wife, from leaving to remarry.',
    'his_girl_friday/his_girl_friday.mp4'),
  film('haunted', 'House on Haunted Hill', 1959, 75, 'Horror', 'William Castle, public domain',
    'Five strangers will each earn $10,000 if they last one night in a rented mansion.',
    'house_on_haunted_hill_ipod/house_on_haunted_hill.mp4'),
  film('living', 'Night of the Living Dead', 1968, 96, 'Horror', 'George A. Romero, public domain',
    'Strangers barricade a farmhouse as the dead gather outside and tempers fail inside.',
    'Night.Of.The.Living.Dead_1080p/NightOfTheLivingDead_720p.mp4'),
  film('duck', 'Duck and Cover', 1951, 9, 'Documentary', 'US Civil Defense, public domain',
    'Bert the Turtle teaches Cold War schoolchildren what to do when they see the flash.',
    'DuckandC1951/DuckandC1951.mp4'),
];

export const byId = new Map(films.map((f) => [f.id, f]));
export const featured = films.filter((f) => f.hero);

const pick = (...ids) => ids.map((id) => byId.get(id));

export const rows = [
  { title: 'Open movies from Blender', films: pick('sintel', 'bunny', 'cosmos', 'spring', 'elephants', 'tears', 'llama3') },
  { title: 'Public-domain classics', films: pick('sherlock', 'friday', 'nosferatu', 'moon', 'living', 'haunted', 'duck') },
  { title: 'Lights on for these', films: pick('nosferatu', 'living', 'haunted') },
  { title: 'Under 15 minutes', films: films.filter((f) => f.minutes < 15) },
  { title: 'For a laugh', films: films.filter((f) => f.genre === 'Comedy') },
];

export function searchFilms(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return films.filter((f) => {
    const text = `${f.title} ${f.genre} ${f.year} ${f.credit} ${f.blurb}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

export function runtime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ');
}
