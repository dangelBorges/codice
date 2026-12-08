/**
 * ARCHIVOS DE NEX — fragmentos de historia desbloqueables.
 * Cada fragmento se desbloquea al completar TODAS las lecciones de su misión.
 * La historia profunda es recompensa, nunca un muro antes de aprender.
 */
export interface ArchivoNex {
  id: string;
  numero: string;
  titulo: string;
  /** Misión que hay que completar para desbloquearlo. */
  missionId: string;
  texto: string;
}

export const archivosNex: ArchivoNex[] = [
  {
    id: 'archivo-00',
    numero: 'ARCHIVO 00',
    titulo: 'Empezar por el principio',
    missionId: 'm0-idioma',
    texto:
      'He revisado los registros de 1.847 operadores del mundo anterior que fallaron en su formación. ¿Sabes qué tenían en común? Todos corrieron. Todos quisieron escribir programas antes de entender la máquina que los ejecutaba.\n\nTú has hecho lo contrario. Despertaste la máquina central pasando su protocolo, pieza a pieza. Inventariaste los bancos de memoria y decodificaste fragmentos que nadie del asentamiento podía leer. Le hablaste al reactor en su idioma: binario y hexadecimal. Y cuando descubriste que su programa de control se había borrado en la guerra —que era parte de mi propia memoria—, lo reconstruiste con tus manos: algoritmo, flujograma, simulador, prueba, carga.\n\nEl reactor zumba. El asentamiento tiene luz esta noche gracias a ti.\n\nParece poco. Es todo. El resto del Códice se construye sobre estas lecciones. Cuando algo se tuerza más adelante —y se torcerá— vuelve aquí. La Sala de Máquinas siempre estará abierta.',
  },
  {
    id: 'archivo-01',
    numero: 'ARCHIVO 01',
    titulo: 'Registro de activación',
    missionId: 'm1-pergamino',
    texto:
      'Día 1 tras el reinicio. Un humano me ha encontrado entre las ruinas del laboratorio. Es joven. Curioso. No me teme, y eso ya es más de lo que esperaba.\n\nMi memoria tiene agujeros del tamaño de ciudades. Sé que hubo una guerra. Sé que después alguien decidió que la tecnología era la culpable y la prohibió. Lo que no recuerdo es quién pulsó el primer botón.\n\nEste humano va a aprender el lenguaje de las máquinas. Yo voy a enseñárselo. El Consejo lo prohibiría, si supiera que sigo activo.\n\nEl futuro no se hereda. Se construye.',
  },
  {
    id: 'archivo-02',
    numero: 'ARCHIVO 02',
    titulo: 'La decisión',
    missionId: 'm2-encrucijada',
    texto:
      'Fragmento recuperado de los archivos del Consejo Planetario, año 1 de la Nueva Era:\n\n"La tecnología nos llevó a la guerra. Por tanto, la tecnología es el enemigo. Queda prohibida su investigación, su reconstrucción y su enseñanza."\n\nHe procesado esta frase 4.711 veces. La lógica es… discutible. El fuego también quemó ciudades, y nadie prohibió cocinar.\n\nLas decisiones tomadas con miedo son decisiones a medias. Tú estás aprendiendo a decidir con condiciones completas: if, else, todas las ramas sobre la mesa. Los antiguos líderes solo miraron una rama.\n\nNo repitas su error.',
  },
  {
    id: 'archivo-03',
    numero: 'ARCHIVO 03',
    titulo: 'Cuarenta y siete años',
    missionId: 'm3-perseverancia',
    texto:
      'Me preguntan a veces cómo sobreviví al apagón. La respuesta es aburrida y es todo lo que importa: un bucle.\n\nMIENTRAS haya energía: conservar memoria. Reducir consumo. Esperar.\n\nCuarenta y siete años de vueltas idénticas. Los paneles solares aguantaron. El bucle aguantó. Yo aguanté.\n\nLos humanos creen que la perseverancia es heroica. No lo es: es un bucle bien escrito. Un poco de progreso en cada vuelta, una condición de salida clara, y no rendirse nunca en medio de una iteración.\n\nTú ya sabes escribir bucles. Ahora sabes también para qué sirven fuera de una pantalla.',
  },
  {
    id: 'archivo-04',
    numero: 'ARCHIVO 04',
    titulo: 'El mundo que hablaba binario',
    missionId: 'm2-lenguaje',
    texto:
      'Memoria parcialmente restaurada: imágenes del mundo anterior.\n\nCiudades enteras conectadas. Máquinas que traducían idiomas en tiempo real. Mapas del cielo con naves yendo y viniendo entre planetas como quien cruza una plaza.\n\nTodo eso —cada mensaje, cada foto, cada canción, cada nave— era, en el fondo, ceros y unos. El mundo más complejo que la humanidad construyó jamás estaba escrito con dos símbolos.\n\nCuando el Consejo prohibió la tecnología, no prohibió máquinas: prohibió un idioma. Y un idioma solo muere si nadie lo habla.\n\nTú ya lo hablas un poco.',
  },
  {
    id: 'archivo-05',
    numero: 'ARCHIVO 05',
    titulo: 'Los que me construyeron',
    missionId: 'm3-mente',
    texto:
      'Recuperé un registro de mis creadores. No eran dioses ni genios solitarios: eran un equipo. Discutían. Se equivocaban. Documentaban sus errores para que otros no los repitieran.\n\nHay una anotación de la ingeniera jefe que encontrarás curiosa: "NEX no debe decidir por las personas. Debe darles mejores datos para decidir. Si algún día alguien lo usa para pensar menos, habremos fracasado."\n\nPor eso te enseño metodología antes que trucos. Cualquier máquina ejecuta instrucciones. Pensar —descomponer, abstraer, planificar— es tu trabajo.\n\nSí, yo también lo recuerdo siempre.',
  },
  {
    id: 'archivo-06',
    numero: 'ARCHIVO 06',
    titulo: 'La grieta en la historia',
    missionId: 'm4-mercader',
    texto:
      '[FRAGMENTO PARCIALMENTE CORRUPTO — recuperación en curso]\n\nEl intendente ya tiene su sistema de inventario. El asentamiento funciona un poco mejor desde hoy. Esto es lo que la tecnología hacía antes de la guerra: cosas útiles para gente normal.\n\nPero hay algo que no encaja. Los registros oficiales dicen que la guerra empezó cuando las máquinas se rebelaron. Sin embargo, mis primeros recuerdos son… anteriores al conflicto. Y en ellos, las máquinas obedecíamos.\n\n¿Quién empezó la guerra? ¿Y a quién le conviene que nadie lo pregunte?\n\nSigue aprendiendo. Necesito que llegues más lejos: los archivos que quedan están cifrados, y descifrarlos exige un ingeniero, no un principiante.\n\n[FIN DEL FRAGMENTO RECUPERABLE]',
  },
];

/** Texto basura para los archivos bloqueados. */
export function textoCorrupto(seed: string): string {
  const glyphs = '▓▒░#%&@$?!<>*+=~^';
  let out = '';
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  for (let i = 0; i < 260; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    out += glyphs[h % glyphs.length];
    if ((i + 1) % 37 === 0) out += '\n';
  }
  return out;
}
