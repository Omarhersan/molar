export const getTreatmentClass = (treatmentName?: string): string => {
  if (!treatmentName) return 'treatment-default';
  const lower = treatmentName.toLowerCase();

  if (lower.match(/ortodoncia|bracket|banda|arco|cementar|ligar|retención|retenedor|férula|ferula|bionator|hawley|mentonera|máscara|tma|niti|essix|invisalign|invisaline|stripping|guarda|placa|hyrax|haas|péndulo|pendulo|lip bumper|gosh|arling|apex|modelo|montaje|separadores|elástico|módulo|cadena/))
    return 'treatment-ortodoncia';
  if (lower.match(/limpieza|blanqueamiento|profilaxis|sarro|raspado|fluor|flúor|sellador|cepillo/))
    return 'treatment-limpieza';
  if (lower.match(/resina|empaste|amalgama|obturación|recubrimiento/))
    return 'treatment-resina';
  if (lower.match(/extracción|cirugía|cirugia|exodoncia|quirúrgico/))
    return 'treatment-extraccion';
  if (lower.match(/endodoncia|pulpectomía|conducto/))
    return 'treatment-endodoncia';
  if (lower.match(/implante|prótesis|protesis|corona|puente|carilla|onlay|inlay|poste|provisional|metal|porcelana/))
    return 'treatment-implante';
  if (lower.match(/consulta|diagnóstico|valoración|revisión|radiografía|foto|registro|no asistió|abono/))
    return 'treatment-consulta';
  return 'treatment-default';
};

const ABBREVIATIONS: Record<string, string> = {
  'raspado': 'rasp', 'radicular': 'rad', 'recementado': 'rec', 'bracket': 'bkt',
  'brackets': 'bkts', 'preparación': 'prep', 'preparacion': 'prep', 'impresión': 'impr',
  'impresion': 'impr', 'revisión': 'rev', 'revision': 'rev', 'rehabilitación': 'rehab',
  'rehabilitacion': 'rehab', 'operatoria': 'oper', 'profilaxis': 'prof',
  'blanqueamiento': 'blanq', 'endodoncia': 'endo', 'extracción': 'ext', 'extraccion': 'ext',
  'cirugía': 'cir', 'cirugia': 'cir', 'consulta': 'cons', 'diagnóstico': 'dx',
  'diagnostico': 'dx', 'valoración': 'val', 'valoracion': 'val', 'radiografía': 'rx',
  'radiografia': 'rx', 'corona': 'cor', 'prótesis': 'prot', 'protesis': 'prot',
  'implante': 'impl', 'ortodoncia': 'orto', 'cementado': 'cem', 'cementar': 'cem',
  'provisional': 'prov', 'conducto': 'cond', 'conductos': 'cond', 'pulpectomía': 'pulp',
  'pulpectomia': 'pulp', 'resina': 'res', 'obturación': 'obt', 'obturacion': 'obt',
  'recubrimiento': 'recub', 'sellador': 'sell', 'selladores': 'sell',
  'fluorización': 'fluor', 'fluorizacion': 'fluor', 'periapical': 'pa',
  'panorámica': 'pan', 'panoramica': 'pan', 'inferior': 'inf', 'superior': 'sup',
  'anterior': 'ant', 'posterior': 'post', 'bilateral': 'bilat', 'removible': 'remov',
  'completa': 'comp', 'parcial': 'parc', 'temporal': 'temp', 'permanente': 'perm',
  'ajuste': 'aj', 'tratamiento': 'tx', 'activación': 'activ', 'activacion': 'activ',
  'retención': 'ret', 'retencion': 'ret', 'retenedor': 'ret', 'fotografías': 'fotos',
  'fotografias': 'fotos', 'modelos': 'mod', 'separadores': 'sep',
  'elásticos': 'elast', 'elasticos': 'elast', 'exodoncia': 'exo',
  'quirúrgico': 'qx', 'quirurgico': 'qx', 'recementar': 'rec',
  'colocación': 'col', 'colocacion': 'col', 'reposición': 'repos', 'reposicion': 'repos',
  'eliminación': 'elim', 'eliminacion': 'elim', 'construcción': 'constr',
  'construccion': 'constr', 'aplicación': 'aplic', 'aplicacion': 'aplic',
  'coordinación': 'coord', 'coordinacion': 'coord', 'nivelación': 'nivel',
  'nivelacion': 'nivel', 'consolidación': 'consol', 'consolidacion': 'consol',
  'terminación': 'term', 'terminacion': 'term', 'con': 'c/', 'sin': 's/',
  'dental': 'dent', 'dentales': 'dent',
};

const TREATMENT_OVERRIDES: Record<string, string> = {
  'raspado radicular una cita': 'rasp rad',
  'onlay metal/resina preparación c/impr': 'onlay prep c/impr',
  'revision, rehabilitacion/ operatoria': 'Rev Rehab opr',
};

const STOP_WORDS = new Set([
  'de', 'la', 'el', 'los', 'las', 'del', 'en',
  'para', 'por', 'y', 'e', 'o', 'u', 'al', 'un', 'una',
]);

export const abbreviateTreatment = (name?: string): string => {
  if (!name) return '-';
  const override = TREATMENT_OVERRIDES[name.toLowerCase()];
  if (override) return override;
  return name
    .split(/\s+/)
    .map(word => ABBREVIATIONS[word.toLowerCase()] || word)
    .filter(word => !STOP_WORDS.has(word.toLowerCase()))
    .join(' ');
};
