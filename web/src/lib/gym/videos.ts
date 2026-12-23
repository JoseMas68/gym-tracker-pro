// Vídeos de técnica (YouTube) por ejercicio.
import { ejercicioBase } from "./catalogo";

export type MapaVideos = Record<string, string>;
export type MapaOcultos = Record<string, boolean>;

export const VIDEOS: Record<string, { id: string; tip: string }> = {
 'Leg Press': {id:'voXz7k7PXIA', tip:'Pies a la anchura de la cadera, baja hasta que la rodilla llegue a 90° sin despegar la zona lumbar.'},
 'Leg Extension': {id:'SguKyjZ6y9Q', tip:'Sube sin lanzar el peso y aguanta un segundo arriba apretando el cuádriceps.'},
 'Seated Leg Curling': {id:'XG2XVE_VcTM', tip:'Ajusta el respaldo y tira con los isquios sin levantar la cadera del asiento.'},
 'Lying Leg Curl': {id:'NxPR7G_YNHI', tip:'Cadera pegada al banco; no arquees la espalda al subir el peso.'},
 'Aductor': {id:'CXN5eiQgPpI', tip:'Abre despacio y controla la vuelta: el aductor trabaja al volver, no al abrir.'},
 'Abductor': {id:'HJLzMM_naPg', tip:'Torso ligeramente inclinado hacia delante para notar más el glúteo medio.'},
 'Hip Thrust máquina': {id:'sxOrVuCvWq4', tip:'Empuja con los talones y aprieta el glúteo arriba sin hiperextender la espalda.'},
 'Gemelos en máquina': {id:'jeGHLQoKfPk', tip:'Recorrido completo: talón abajo, pausa de un segundo arriba.'},
 'Hack Squat': {id:'6TufuaMvS-E', tip:'Rodillas en línea con los pies, baja controlado hasta el rango que te permita tu movilidad.'},
 'Smith en cuclillas': {id:'7cxG2c2j6es', tip:'Coloca los pies algo adelantados y baja manteniendo el pecho alto.'},
 'Sentadilla': {id:'l3m4FnO1GQk', tip:'Pies a la anchura de los hombros, rodillas hacia fuera y baja hasta romper la paralela si puedes.'},
 'Sentadilla búlgara': {id:'8wNrEcQ0H2k', tip:'Pie trasero en el banco y el delantero lo bastante adelante para que la rodilla no se vaya de puntillas.'},
 'Peso muerto rumano': {id:'cWwfa0oniqI', tip:'Rodilla casi recta, cadera atrás y la barra pegada a las piernas; notas el estiramiento del isquio.'},
 'Peso muerto convencional': {id:'m_SEtvGccXg', tip:'Barra sobre el medio pie, espalda neutra y empuja el suelo con las piernas.'},
 'Zancadas con mancuernas': {id:'tCl2EQvSJeY', tip:'Paso largo, rodilla trasera cerca del suelo y torso erguido.'},
 'Step up': {id:'fqHsy4g0V3o', tip:'Empuja con la pierna de arriba sin ayudarte del impulso de la de abajo.'},
 'Gemelos de pie': {id:'MGGna9eg8_c', tip:'Sube todo lo posible y baja hasta notar el estiramiento completo.'},
 'Press Horizontal': {id:'qmb-6KOXvJI', tip:'Escápulas juntas, muñecas firmes y recorrido completo sin bloquear de golpe.'},
 'Press banca': {id:'RCxikBS5Qy8', tip:'Codos a unos 45°, barra a la línea del pecho y pies firmes en el suelo.'},
 'Press inclinado mancuernas': {id:'RmWvjNwbxGc', tip:'Banco a 30-45°, mancuernas alineadas con el pecho alto.'},
 'Peck Deck': {id:'rOrr4kSwQpE', tip:'Codos a la altura de los hombros y junta las manos sin choque brusco.'},
 'Peck Black': {id:'b2r_2yjReYg', tip:'Controla la vuelta: la fase excéntrica es donde más se gana.'},
 'Aperturas con mancuernas': {id:'hjOUw6fsAzA', tip:'Codo semiflexionado fijo y abre hasta notar el estiramiento del pectoral.'},
 'Cruce de poleas': {id:'ocEr0Yb_wdQ', tip:'Lleva las manos a cruzarse delante del cuerpo y aprieta un segundo.'},
 'Fondos en paralelas': {id:'s5BLhbKWD3E', tip:'Inclina el torso hacia delante para que trabaje el pecho; no bajes más de lo que tu hombro tolere.'},
 'Lat Pulldown': {id:'7TWUcyIjNrk', tip:'Pecho arriba y tira con los codos hacia las costillas, no con las manos.'},
 'Jalón al pecho': {id:'9PfMG7pjIYU', tip:'Agarre algo más ancho que los hombros y sin balancear el torso.'},
 'Pulley Row': {id:'LyZH4UGdDTc', tip:'Torso quieto, lleva los codos atrás y junta las escápulas.'},
 'Remo con mancuerna': {id:'', tip:'Apoya una mano en el banco, espalda plana y tira hacia la cadera.'},
 'Remo en barra': {id:'', tip:'Cadera atrás, espalda neutra y barra hacia el ombligo.'},
 'Dominadas': {id:'', tip:'Hombros abajo antes de tirar y baja controlado hasta estirar bien.'},
 'Pullover en polea': {id:'', tip:'Codos semiflexionados y lleva la barra en arco hasta la cadera.'},
 'Face pull': {id:'', tip:'Cuerda a la altura de los ojos y separa las manos al tirar.'},
 'Deltoid Press': {id:'wNFECkm8dic', tip:'Codos algo adelantados y sube sin arquear la espalda.'},
 'Press militar': {id:'', tip:'Abdomen firme, barra desde la clavícula y cabeza ligeramente atrás al pasar.'},
 'Elevaciones laterales': {id:'TKd7XMzvaQ4', tip:'El codo guía el movimiento, sube hasta la altura del hombro y sin impulso.'},
 'Pájaros con mancuernas': {id:'', tip:'Torso inclinado, abre con los codos y aprieta la parte trasera del hombro.'},
 'Press Arnold': {id:'', tip:'Gira las palmas al subir y termina con las mancuernas arriba y cerca.'},
 'Hammer Curl Biceps': {id:'IEuVnX7nZN8', tip:'Palmas enfrentadas todo el recorrido, sin mover el codo del costado.'},
 'Curl bíceps': {id:'WrpQYs_n_Pw', tip:'Codo fijo y baja controlando la bajada, sin balanceo.'},
 'Curl martillo': {id:'', tip:'Agarre neutro y muñeca firme; trabaja también el braquial.'},
 'Curl en polea': {id:'', tip:'Tensión constante: la polea mantiene el estímulo en todo el recorrido.'},
 'Extensión tríceps': {id:'', tip:'Codos pegados a la cabeza y extiende sin abrirlos.'},
 'Extensión tríceps en polea': {id:'', tip:'Codos fijos al costado, empuja hasta bloquear y vuelve controlado.'},
 'Fondos en banco': {id:'', tip:'Manos en el borde, baja hasta 90° de codo y sube sin encoger los hombros.'},
 'Abdominales': {id:'99PKcb1kZQ4', tip:'Enrolla la columna sin tirar del cuello; exhala al subir.'},
 'Plancha': {id:'3AM7L2k7BEw', tip:'Cuerpo en línea recta, glúteo y abdomen apretados, sin hundir la cadera.'},
 'Elevación de piernas': {id:'sJPiG5aJywE', tip:'Zona lumbar pegada y sube las piernas sin balancear.'},
 'Cardio': {id:'vwfaFckD1JI', tip:'Mantén un ritmo que te permita hablar en frases cortas.'},
 'Romanian Deadlift': {id:'CBOhr6H7BEY', tip:''},
 'Press de pechó plano': {id:'CoUkRsxRHUQ', tip:''},
 'Press de pechó inclinado': {id:'DfgI6sGn9iQ', tip:''},
};
// Grafías alternativas que comparten vídeo con el ejercicio principal
const VIDEO_ALIAS: Record<string, string> = { "Elevación lateral": "Elevaciones laterales", "Peck back": "Peck Black" };

/** El vídeo se busca por el nombre exacto y, si no hay, por los otros nombres del mismo ejercicio. */
const nombreVideo = (nombre: string) => {
  if (VIDEOS[nombre]) return nombre;
  if (VIDEO_ALIAS[nombre]) return VIDEO_ALIAS[nombre];
  const b = ejercicioBase(nombre);
  return (b && [b.nombre, ...b.alias].find((n) => VIDEOS[n])) || nombre;
};
export function videoIdDe(nombre: string, propios: MapaVideos, ocultos: MapaOcultos): string {
  if (!nombre) return "";
  if (propios[nombre]) return propios[nombre];
  if (ocultos[nombre]) return "";
  const v = VIDEOS[nombreVideo(nombre)];
  return (v && v.id) || "";
}
export function videoTip(nombre: string): string {
  const v = VIDEOS[nombreVideo(nombre)];
  return (v && v.tip) || "";
}
export function extraerIdYouTube(texto: string): string {
  const t = (texto || "").trim();
  if (!t) return "";
  const m = t.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([A-Za-z0-9_-]{6,})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{6,}$/.test(t) ? t : "";
}
export const busquedaYouTube = (n: string) =>
  "https://www.youtube.com/results?search_query=" + encodeURIComponent("cómo hacer " + n + " técnica shorts");
