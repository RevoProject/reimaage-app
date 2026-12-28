export interface Command {
  id: string;
  label: string;
  /** Where the function lives in the UI, e.g. "Layer › Mask". */
  group: string;
  shortcut?: string;
  icon?: any;
}

/** Other names people type for a function (English and Polish). */
const synonyms: Record<string, string> = {
  'new-project': 'create document nowy projekt',
  'open-image': 'load photo heic tiff pdf illustrator ai coreldraw cdr svg otwórz obraz zdjęcie',
  'open-project': 'load psd otwórz projekt',
  'import-layer': 'place photo importuj obraz',
  'import-svg': 'vector importuj wektor',
  'save': 'psd zapisz projekt',
  'save-as': 'psd reevimg format zapisz jako',
  'export': 'download jpg jpeg png webp gif tiff bmp ico pdf svg eksport pobierz',
  'quick-export-png': 'download szybki eksport',
  'export-psd': 'photoshop eksport',
  'import-psd': 'photoshop import',
  'undo': 'cofnij',
  'redo': 'ponów',
  'cut': 'wytnij',
  'copy': 'kopiuj',
  'paste': 'wklej',
  'delete': 'remove clear usuń',
  'select-all': 'zaznacz wszystko',
  'deselect': 'clear selection odznacz',
  'select-inverse': 'invert selection odwróć zaznaczenie',
  'select-feather': 'soften edge wtapianie zmiękcz',
  'select-expand': 'grow rozszerz zaznaczenie',
  'select-contract': 'shrink zwęź zaznaczenie',
  'image-size': 'resize scale dimensions rozmiar obrazu skaluj',
  'canvas-size': 'resize dimensions rozmiar płótna',
  'rotate-left': 'obróć w lewo',
  'rotate-right': 'obróć w prawo',
  'flip-h': 'mirror odbij poziomo lustro',
  'flip-v': 'mirror odbij pionowo lustro',
  'add-layer': 'new layer dodaj nowa warstwa',
  'duplicate-layer': 'copy layer powiel warstwa',
  'delete-layer': 'remove layer usuń warstwa',
  'merge-down': 'scal warstwy',
  'layer-via-copy': 'duplicate new layer from selection nowa warstwa kopia zaznaczenia',
  'group': 'folder grupa grupuj warstwy',
  'ungroup': 'folder rozgrupuj warstwy',
  'clipping-mask': 'clip maska przycinająca przytnij do warstwy',
  'rasterize': 'convert text pixels rasteryzuj tekst',
  'edit-layer': 'change text adjustment edytuj tekst warstwę korektę',
  'layer-up': 'move layer order warstwa wyżej do góry',
  'layer-down': 'move layer order warstwa niżej w dół',
  'fill-fg': 'paint wypełnij kolorem pierwszoplanowym',
  'fill-bg': 'paint wypełnij kolorem tła',
  'swap-colors': 'exchange zamień kolory',
  'default-colors': 'black white reset domyślne kolory czarny biały',
  'free-transform': 'scale resize rotate skaluj obróć przekształć transformacja',
  'sepia': 'old photo brown stare zdjęcie',
  'vintage': 'retro old photo film stare zdjęcie',
  'flatten': 'merge all spłaszcz obraz',
  'mask-from-selection': 'maska z zaznaczenia',
  'mask-reveal-all': 'maska pokaż',
  'mask-hide-all': 'maska ukryj',
  'mask-delete': 'remove usuń maska',
  'mask-toggle': 'włącz wyłącz maska',
  'brightness': 'light jasność kontrast',
  'levels': 'histogram poziomy',
  'curves': 'tone krzywe',
  'exposure': 'light ekspozycja',
  'vibrance': 'jaskrawość',
  'hue-sat': 'color barwa nasycenie kolor',
  'color-balance': 'balans kolorów',
  'channel-mixer': 'mikser kanałów',
  'invert': 'negative negatyw odwróć kolory',
  'clarity': 'local contrast przejrzystość klarowność',
  'twirl': 'distort zawirowanie zniekształć',
  'pixelate': 'mosaic stylize mozaika pikselizacja',
  'remove-bg': 'cut out transparent usuń tło',
  'layer-styles': 'shadow glow stroke blending options cień poświata style warstwy',
  'close': 'zamknij projekt',
  'toggle-history': 'historia panel',
  'bw': 'grayscale monochrome czarno-biały',
  'photo-filter': 'filtr fotograficzny',
  'gaussian-blur': 'rozmycie',
  'unsharp-mask': 'sharpen wyostrz',
  'reduce-noise': 'denoise szum odszumianie',
  'zoom-in': 'powiększ',
  'zoom-out': 'pomniejsz',
  'fit-screen': 'dopasuj do ekranu',
  'zoom-100': 'zoom actual size rozmiar rzeczywisty',
  'toggle-pixel-grid': 'siatka pikseli',
  'shortcuts': 'keys help skróty klawiszowe pomoc',
  'about': 'version license o programie',
  'tool:move': 'przesuń',
  'tool:marquee': 'select rectangle ellipse zaznacz prostokąt',
  'tool:lasso': 'select freehand polygonal zaznacz wielokątne',
  'tool:healing': 'retouch repair spot blemish pędzel korygujący napraw skazę retusz',
  'tool:gradient': 'fill blend przejście tonalne',
  'tool:bucket': 'fill color wiadro wypełnij kolorem',
  'tool:magic-wand': 'select color różdżka',
  'tool:crop': 'trim kadruj przytnij',
  'tool:eyedropper': 'pick color pipeta kroplomierz',
  'tool:brush': 'paint draw pędzel maluj rysuj',
  'tool:eraser': 'erase gumka',
  'tool:clone': 'retouch stempel klonuj',
  'tool:text': 'type font tekst napis',
  'tool:shape': 'rectangle ellipse line kształt linia',
  'tool:hand': 'pan rączka przesuwanie',
  'tool:zoom': 'lupa',
};

export function normalize(text: string): string {
  return text.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function score(term: string, label: string, extra: string): number {
  if (label.startsWith(term)) return 4;
  if (label.split(/[^a-z0-9]+/).some(word => word.startsWith(term))) return 3;
  if (extra.split(/[^a-z0-9]+/).some(word => word.startsWith(term))) return 2;
  if (label.includes(term)) return 1;
  return 0;
}

/** Every typed word must match. */
export function searchCommands(commands: Command[], query: string): Command[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return commands;

  // New adjustment layers are found under the same words as the adjustments themselves.
  const wordsFor = (id: string) => synonyms[id] ?? synonyms[id.replace('new-adjustment:', '')] ?? '';

  return commands
    .map((command, order) => {
      const label = normalize(command.label);
      const extra = normalize(`${command.group} ${wordsFor(command.id)}`);
      const scores = terms.map(term => score(term, label, extra));
      return { command, order, total: scores.includes(0) ? 0 : scores.reduce((a, b) => a + b, 0) };
    })
    .filter(r => r.total > 0)
    .sort((a, b) =>
      b.total - a.total || a.order - b.order)
    .map(r => r.command);
}
