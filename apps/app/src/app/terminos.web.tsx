import { PaginaLegal } from '@/componentes/web/pagina-legal';
import { TERMINOS } from '@/datos/legal';

export default function Terminos() {
  return <PaginaLegal documento={TERMINOS} />;
}
