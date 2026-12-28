const fs = require('fs');
const path = require('path');

/** `{ Pill }` → `lucide-react-native/icons/pill`: solo viajan los iconos que se usan, no los dos mil del catálogo. */
const catalogo = () => {
  const raiz = path.dirname(require.resolve('lucide-react-native'));
  const indice = fs.readFileSync(path.join(raiz, '../esm/lucide-react-native.mjs'), 'utf8');
  const archivos = new Map();
  for (const [, nombres, archivo] of indice.matchAll(/export \{([^}]*)\} from '\.\/icons\/([\w-]+)\.mjs'/g)) {
    for (const [, nombre] of nombres.matchAll(/default as (\w+)/g)) archivos.set(nombre, archivo);
  }
  if (archivos.size === 0) throw new Error('No se pudo leer el catálogo de iconos de lucide-react-native.');
  return archivos;
};

module.exports = ({ types: t }) => {
  const archivos = catalogo();
  return {
    name: 'iconos-sueltos',
    visitor: {
      Program: {
        // A la salida: TypeScript ya quitó los `import type`.
        exit(programa) {
          for (const ruta of programa.get('body')) {
            if (!ruta.isImportDeclaration() || ruta.node.source.value !== 'lucide-react-native') continue;
            const quedan = [];
            const sueltos = [];
            for (const pieza of ruta.node.specifiers) {
              const archivo = t.isImportSpecifier(pieza) && archivos.get(pieza.imported.name ?? pieza.imported.value);
              if (archivo) {
                sueltos.push(t.importDeclaration([t.importDefaultSpecifier(pieza.local)], t.stringLiteral(`lucide-react-native/icons/${archivo}`)));
              } else quedan.push(pieza);
            }
            if (sueltos.length === 0) continue;
            if (quedan.length > 0) sueltos.push(t.importDeclaration(quedan, ruta.node.source));
            ruta.replaceWithMultiple(sueltos);
          }
          programa.scope.crawl();
        },
      },
    },
  };
};
